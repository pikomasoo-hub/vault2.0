-- RLS: deny by default. Tables with no policy (visitor_usage, share_links) are service-role only.
alter table public.profiles            enable row level security;
alter table public.admin_users         enable row level security;
alter table public.visitor_usage       enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.payment_events      enable row level security;
alter table public.premium_access      enable row level security;
alter table public.encrypted_files     enable row level security;
alter table public.share_links         enable row level security;
alter table public.site_settings       enable row level security;
alter table public.site_content        enable row level security;
alter table public.theme_settings      enable row level security;
alter table public.notifications       enable row level security;
alter table public.audit_logs          enable row level security;

-- profiles: own row (display_name only editable via update), admins read all
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- admin_users: admins can see roster; changes happen only via service role / owner tooling
create policy admin_users_select on public.admin_users for select using (public.is_admin());

-- payments: users insert their own pending rows; read own; admins read all.
-- Status changes ONLY through approve_payment / reject_payment functions below.
create policy pay_insert on public.payment_submissions for insert
  with check (user_id = auth.uid() and status = 'pending' and reviewed_by is null);
create policy pay_select on public.payment_submissions for select
  using (user_id = auth.uid() or public.is_admin());
create policy pay_events_select on public.payment_events for select
  using (public.is_admin() or exists (select 1 from public.payment_submissions p
         where p.id = payment_id and p.user_id = auth.uid()));

-- premium: read own; no client writes
create policy premium_select on public.premium_access for select
  using (user_id = auth.uid() or public.is_admin());

-- files: owners manage own rows; premium required to insert
create policy files_select on public.encrypted_files for select using (owner_id = auth.uid() or public.is_admin());
create policy files_insert on public.encrypted_files for insert with check (
  owner_id = auth.uid() and exists (select 1 from public.premium_access
    where user_id = auth.uid() and revoked_at is null));
create policy files_delete on public.encrypted_files for delete using (owner_id = auth.uid() or public.is_admin());
create policy files_update on public.encrypted_files for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- CMS: public reads published/public rows; only admins write
create policy settings_public_read on public.site_settings for select using (is_public or public.is_admin());
create policy settings_admin_write on public.site_settings for all
  using (public.has_admin_role(array['owner','admin'])) with check (public.has_admin_role(array['owner','admin']));
create policy content_public_read on public.site_content for select using (published or public.is_admin());
create policy content_admin_write on public.site_content for all
  using (public.has_admin_role(array['owner','admin'])) with check (public.has_admin_role(array['owner','admin']));
create policy theme_public_read on public.theme_settings for select using (mode = 'published' or public.is_admin());
create policy theme_admin_write on public.theme_settings for all
  using (public.has_admin_role(array['owner','admin'])) with check (public.has_admin_role(array['owner','admin']));

-- notifications: own only
create policy notif_select on public.notifications for select using (user_id = auth.uid());
create policy notif_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- audit: admins read; inserts via service role / security-definer functions only
create policy audit_select on public.audit_logs for select using (public.is_admin());

-- Atomic payment approval: locks the row, blocks double approval, activates premium once.
create or replace function public.approve_payment(p_payment_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payment_submissions%rowtype; target uuid;
begin
  if not public.has_admin_role(array['owner','admin']) then raise exception 'forbidden'; end if;
  select * into pay from public.payment_submissions where id = p_payment_id for update;
  if not found then raise exception 'payment not found'; end if;
  if pay.status <> 'pending' then raise exception 'payment already %', pay.status; end if;

  target := pay.user_id;
  if target is null then
    select id into target from public.profiles where lower(email) = lower(pay.email);
  end if;
  if target is null then raise exception 'no account found for %; ask the user to register first', pay.email; end if;

  update public.payment_submissions set status='approved', reviewed_by=auth.uid(), reviewed_at=now(),
    internal_note = coalesce(p_note, internal_note), user_id = target where id = pay.id;
  insert into public.premium_access (user_id, payment_id, activated_by)
    values (target, pay.id, auth.uid()) on conflict (user_id) do nothing;
  insert into public.payment_events (payment_id, actor_id, action, note) values (pay.id, auth.uid(), 'approved', p_note);
  insert into public.notifications (user_id, type, title, body) values
    (target, 'payment_approved', 'Payment approved', 'Your payment was verified.'),
    (target, 'premium_activated', 'Lifetime premium activated', 'All premium features are now unlocked.');
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), 'payment.approve', 'payment_submissions', pay.id::text, jsonb_build_object('user_id', target));
end $$;

create or replace function public.reject_payment(p_payment_id uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payment_submissions%rowtype;
begin
  if not public.has_admin_role(array['owner','admin']) then raise exception 'forbidden'; end if;
  if p_reason is null or char_length(trim(p_reason)) = 0 then raise exception 'a rejection reason is required'; end if;
  select * into pay from public.payment_submissions where id = p_payment_id for update;
  if not found then raise exception 'payment not found'; end if;
  if pay.status <> 'pending' then raise exception 'payment already %', pay.status; end if;
  update public.payment_submissions set status='rejected', rejection_reason=p_reason,
    reviewed_by=auth.uid(), reviewed_at=now(), internal_note = coalesce(p_note, internal_note) where id = pay.id;
  insert into public.payment_events (payment_id, actor_id, action, note) values (pay.id, auth.uid(), 'rejected', p_reason);
  if pay.user_id is not null then
    insert into public.notifications (user_id, type, title, body)
      values (pay.user_id, 'payment_rejected', 'Payment not verified', p_reason);
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), 'payment.reject', 'payment_submissions', pay.id::text, jsonb_build_object('reason', p_reason));
end $$;

revoke all on function public.approve_payment(uuid, text) from public, anon;
revoke all on function public.reject_payment(uuid, text, text) from public, anon;
grant execute on function public.approve_payment(uuid, text) to authenticated;
grant execute on function public.reject_payment(uuid, text, text) to authenticated;

-- One-time owner bootstrap. Run in the SQL editor AFTER the owner registers normally.
-- Works only while no admin exists, so it cannot be abused later.
create or replace function public.bootstrap_owner(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if exists (select 1 from public.admin_users) then raise exception 'an admin already exists'; end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'register this email first'; end if;
  insert into public.admin_users (user_id, role, created_by) values (uid, 'owner', uid);
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (uid, 'admin.bootstrap', 'admin_users', uid::text);
end $$;
revoke all on function public.bootstrap_owner(text) from public, anon, authenticated;

-- Private storage buckets + path-scoped policies (first folder = user id)
insert into storage.buckets (id, name, public, file_size_limit) values
  ('encrypted-files', 'encrypted-files', false, 524288000),
  ('receipts', 'receipts', false, 5242880),
  ('branding', 'branding', true, 2097152)
on conflict (id) do nothing;

create policy "own encrypted files" on storage.objects for all to authenticated
  using (bucket_id = 'encrypted-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'encrypted-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own receipts upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "branding public read" on storage.objects for select using (bucket_id = 'branding');
create policy "branding admin write" on storage.objects for all to authenticated
  using (bucket_id = 'branding' and public.has_admin_role(array['owner','admin']))
  with check (bucket_id = 'branding' and public.has_admin_role(array['owner','admin']));
