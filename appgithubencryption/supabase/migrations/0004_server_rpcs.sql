-- Server-side RPCs so the app never needs the service-role key.
create table public.app_secrets (name text primary key, hash text not null);
alter table public.app_secrets enable row level security; -- no policies: unreadable via the API
insert into public.app_secrets values ('server', '6002fc68455c06132f8f2507036692cc52277b906e99d391c3bf39d9c64ba994');

create or replace function public._secret_ok(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_secrets where name='server'
                 and hash = encode(sha256(convert_to(p_secret,'UTF8')),'hex'));
$$;
revoke all on function public._secret_ok(text) from public, anon, authenticated;

-- Anonymous free-usage tracking. Only the Next.js server (which holds the secret) can call it.
create or replace function public.free_usage(p_secret text, p_visitor text, p_ip text, p_max int, p_tz text, p_consume boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone p_tz)::date; v int; ip_total int; ok boolean; consumed boolean := false; reset_in int;
begin
  if not public._secret_ok(p_secret) then raise exception 'forbidden'; end if;
  if p_visitor !~ '^[A-Za-z0-9_-]{16,64}$' then raise exception 'bad visitor id'; end if;
  insert into public.visitor_usage (visitor_id, ip_hash, usage_date, uses) values (p_visitor, p_ip, d, 0)
    on conflict (visitor_id, usage_date) do nothing;
  select uses into v from public.visitor_usage where visitor_id = p_visitor and usage_date = d for update;
  select coalesce(sum(uses),0) into ip_total from public.visitor_usage where ip_hash = p_ip and usage_date = d;
  ok := v < p_max and ip_total < greatest(p_max * 3, 3);   -- also caps cookie-clearing from one network
  if p_consume and ok then
    update public.visitor_usage set uses = uses + 1 where visitor_id = p_visitor and usage_date = d returning uses into v;
    consumed := true; ok := v < p_max and ip_total + 1 < greatest(p_max * 3, 3);
  end if;
  reset_in := extract(epoch from (((d + 1)::timestamp at time zone p_tz) - now()))::int;
  return jsonb_build_object('used', v, 'limit', p_max, 'allowed', ok, 'consumed', consumed, 'reset_in', reset_in);
end $$;
revoke all on function public.free_usage(text,text,text,int,text,boolean) from public, authenticated;
grant execute on function public.free_usage(text,text,text,int,text,boolean) to anon;

-- Share links: owners manage rows; recipients resolve by token hash (token is 256-bit random).
create policy share_owner_select on public.share_links for select
  using (exists (select 1 from public.encrypted_files f where f.id = file_id and f.owner_id = auth.uid()));
create policy share_owner_insert on public.share_links for insert
  with check (created_by = auth.uid() and exists (select 1 from public.encrypted_files f where f.id = file_id and f.owner_id = auth.uid()));
create policy share_owner_update on public.share_links for update
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create or replace function public.get_share(p_token_hash text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('path', f.storage_path, 'size', f.size_bytes, 'expires_at', s.expires_at)
  from public.share_links s join public.encrypted_files f on f.id = s.file_id
  where s.token_hash = p_token_hash and s.revoked_at is null
    and (s.expires_at is null or s.expires_at > now()) and (f.expires_at is null or f.expires_at > now());
$$;
grant execute on function public.get_share(text) to anon, authenticated;

create or replace function public.is_path_shared(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.share_links s join public.encrypted_files f on f.id = s.file_id
    where f.storage_path = p_path and s.revoked_at is null
      and (s.expires_at is null or s.expires_at > now()) and (f.expires_at is null or f.expires_at > now()));
$$;
grant execute on function public.is_path_shared(text) to anon, authenticated;
create policy "shared encrypted files readable" on storage.objects for select to anon, authenticated
  using (bucket_id = 'encrypted-files' and public.is_path_shared(name));

-- Quota + retention enforced in the database, not the browser.
create or replace function public.files_insert_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; used bigint; max_days int; quota bigint;
begin
  select value into cfg from public.site_settings where key = 'storage';
  quota := coalesce((cfg->>'per_user_gb')::numeric, 5) * 1073741824;
  max_days := coalesce((cfg->>'max_retention_days')::int, 365);
  select coalesce(sum(size_bytes),0) into used from public.encrypted_files where owner_id = new.owner_id;
  if used + new.size_bytes > quota then raise exception 'storage quota exceeded'; end if;
  if new.expires_at is null then new.expires_at := now() + make_interval(days => coalesce((cfg->>'default_retention_days')::int, 90)); end if;
  if new.expires_at > now() + make_interval(days => max_days) then new.expires_at := now() + make_interval(days => max_days); end if;
  return new;
end $$;
create trigger trg_files_guard before insert on public.encrypted_files
  for each row execute function public.files_insert_guard();

-- Payments: validated submission, event, notifications (user + all admins), audit.
create or replace function public.submit_payment(p_email text, p_reference text, p_amount numeric, p_paid_on date, p_receipt text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid; pending int;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if exists (select 1 from public.premium_access where user_id = auth.uid() and revoked_at is null) then raise exception 'premium already active'; end if;
  select count(*) into pending from public.payment_submissions where user_id = auth.uid() and status = 'pending';
  if pending >= 3 then raise exception 'too many pending submissions'; end if;
  if p_paid_on > current_date + 1 or p_paid_on < current_date - 60 then raise exception 'invalid payment date'; end if;
  insert into public.payment_submissions (user_id, email, reference, amount_paid, paid_on, receipt_path)
    values (auth.uid(), lower(trim(p_email)), trim(p_reference), p_amount, p_paid_on, p_receipt) returning id into pid;
  insert into public.payment_events (payment_id, actor_id, action) values (pid, auth.uid(), 'submitted');
  insert into public.notifications (user_id, type, title, body) values (auth.uid(), 'payment_submitted', 'Payment submitted', 'Your payment is awaiting verification.');
  insert into public.notifications (user_id, type, title, body)
    select user_id, 'payment_submitted', 'New payment to verify', 'Reference ' || trim(p_reference) from public.admin_users;
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'payment.submit', 'payment_submissions', pid::text);
  return pid;
end $$;
revoke all on function public.submit_payment(text,text,numeric,date,text) from public, anon;
grant execute on function public.submit_payment(text,text,numeric,date,text) to authenticated;

create or replace function public.add_payment_note(p_payment uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_role(array['owner','admin']) then raise exception 'forbidden'; end if;
  update public.payment_submissions set internal_note = p_note where id = p_payment;
  insert into public.payment_events (payment_id, actor_id, action, note) values (p_payment, auth.uid(), 'note_added', p_note);
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'payment.note', 'payment_submissions', p_payment::text);
end $$;
revoke all on function public.add_payment_note(uuid,text) from public, anon;
grant execute on function public.add_payment_note(uuid,text) to authenticated;

create or replace function public.log_audit(p_action text, p_entity text, p_entity_id text, p_meta jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata) values (auth.uid(), p_action, p_entity, p_entity_id, p_meta);
end $$;
revoke all on function public.log_audit(text,text,text,jsonb) from public, anon;
grant execute on function public.log_audit(text,text,text,jsonb) to authenticated;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'premium', (select count(*) from public.premium_access where revoked_at is null),
    'pending_payments', (select count(*) from public.payment_submissions where status='pending'),
    'files', (select count(*) from public.encrypted_files),
    'storage_bytes', (select coalesce(sum(size_bytes),0) from public.encrypted_files),
    'free_uses_today', (select coalesce(sum(uses),0) from public.visitor_usage where usage_date = current_date),
    'visitors_today', (select count(*) from public.visitor_usage where usage_date = current_date),
    'approved_total', (select coalesce(sum(amount_paid),0) from public.payment_submissions where status='approved'));
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- Users may write their own notifications (file uploaded, security events); admin can revoke premium.
create policy notif_insert_self on public.notifications for insert with check (user_id = auth.uid());
create or replace function public.set_premium_revoked(p_user uuid, p_revoked boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_role(array['owner']) then raise exception 'owner only'; end if;
  update public.premium_access set revoked_at = case when p_revoked then now() else null end where user_id = p_user;
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), case when p_revoked then 'premium.revoke' else 'premium.restore' end, 'premium_access', p_user::text, '{}');
end $$;
revoke all on function public.set_premium_revoked(uuid,boolean) from public, anon;
grant execute on function public.set_premium_revoked(uuid,boolean) to authenticated;
