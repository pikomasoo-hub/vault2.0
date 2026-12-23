-- YungAdz Vault v2 upgrade.
-- Add-only changes in the public schema. Does not touch the predicta schema,
-- predicta tables/functions/triggers, or any existing user data.

-- 1) Profiles: optional username and avatar
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists avatar_url text;
create unique index if not exists uq_profiles_username
  on public.profiles (lower(username)) where username is not null;

-- 2) Folders (private, owner-only)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists idx_folders_owner on public.folders (owner_id, created_at desc);
alter table public.folders enable row level security;
drop policy if exists folders_owner_all on public.folders;
create policy folders_owner_all on public.folders for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- 3) Encrypted files: folder, mime type, trash
alter table public.encrypted_files add column if not exists folder_id uuid references public.folders(id) on delete set null;
alter table public.encrypted_files add column if not exists mime_type text;
alter table public.encrypted_files add column if not exists trashed_at timestamptz;
create index if not exists idx_files_owner_trash on public.encrypted_files (owner_id, trashed_at);

-- 4) Share links: label and access tracking
alter table public.share_links add column if not exists label text;
alter table public.share_links add column if not exists access_count int not null default 0;
alter table public.share_links add column if not exists last_accessed_at timestamptz;

-- Track share accesses and block shares of trashed files
create or replace function public.get_share(p_token_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  update public.share_links s
     set access_count = s.access_count + 1, last_accessed_at = now()
    from public.encrypted_files f
   where f.id = s.file_id and s.token_hash = p_token_hash and s.revoked_at is null
     and f.trashed_at is null
     and (s.expires_at is null or s.expires_at > now())
     and (f.expires_at is null or f.expires_at > now())
  returning jsonb_build_object('path', f.storage_path, 'size', f.size_bytes, 'expires_at', s.expires_at) into result;
  return result;
end $$;
grant execute on function public.get_share(text) to anon, authenticated;

-- 5) Payments: plan label (default keeps existing rows valid)
alter table public.payment_submissions add column if not exists plan text not null default 'lifetime';

-- 6) Support tickets
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 3 and 140),
  category text not null default 'general' check (category in ('general','payment','files','security','account','bug')),
  status text not null default 'open' check (status in ('open','pending','resolved','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tickets_user on public.support_tickets (user_id, created_at desc);
create index if not exists idx_tickets_status on public.support_tickets (status, updated_at desc);
drop trigger if exists trg_tickets_updated on public.support_tickets;
create trigger trg_tickets_updated before update on public.support_tickets
  for each row execute function public.set_updated_at();
alter table public.support_tickets enable row level security;
drop policy if exists tickets_select on public.support_tickets;
create policy tickets_select on public.support_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists tickets_admin_update on public.support_tickets;
create policy tickets_admin_update on public.support_tickets for update to authenticated
  using (public.has_admin_role(array['owner','admin','support']))
  with check (public.has_admin_role(array['owner','admin','support']));

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  is_staff boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_ticket_messages on public.support_messages (ticket_id, created_at);
alter table public.support_messages enable row level security;
drop policy if exists ticket_messages_select on public.support_messages;
create policy ticket_messages_select on public.support_messages for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()));

-- Ticket RPCs (writes go through security-definer functions)
create or replace function public.create_ticket(p_subject text, p_category text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare tid uuid; open_count int;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  p_subject := trim(coalesce(p_subject, ''));
  p_body := trim(coalesce(p_body, ''));
  if char_length(p_subject) < 3 or char_length(p_subject) > 140 then raise exception 'subject must be 3 to 140 characters'; end if;
  if char_length(p_body) < 5 or char_length(p_body) > 4000 then raise exception 'message must be 5 to 4000 characters'; end if;
  if p_category not in ('general','payment','files','security','account','bug') then raise exception 'invalid category'; end if;
  select count(*) into open_count from public.support_tickets where user_id = auth.uid() and status in ('open','pending');
  if open_count >= 5 then raise exception 'you already have 5 open tickets'; end if;
  insert into public.support_tickets (user_id, subject, category) values (auth.uid(), p_subject, p_category) returning id into tid;
  insert into public.support_messages (ticket_id, author_id, body, is_staff) values (tid, auth.uid(), p_body, false);
  insert into public.notifications (user_id, type, title, body) values (auth.uid(), 'support', 'Support ticket opened', p_subject);
  insert into public.notifications (user_id, type, title, body)
    select user_id, 'support', 'New support ticket', p_subject from public.admin_users;
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'support.create', 'support_tickets', tid::text);
  return tid;
end $$;
revoke all on function public.create_ticket(text,text,text) from public, anon;
grant execute on function public.create_ticket(text,text,text) to authenticated;

create or replace function public.add_ticket_message(p_ticket uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.support_tickets; staff boolean;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  p_body := trim(coalesce(p_body, ''));
  if char_length(p_body) < 1 or char_length(p_body) > 4000 then raise exception 'message must be 1 to 4000 characters'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'ticket not found'; end if;
  staff := public.is_admin();
  if t.user_id <> auth.uid() and not staff then raise exception 'forbidden'; end if;
  if t.status = 'closed' then raise exception 'ticket is closed'; end if;
  insert into public.support_messages (ticket_id, author_id, body, is_staff) values (p_ticket, auth.uid(), p_body, staff);
  update public.support_tickets set status = case when staff then 'pending' else 'open' end where id = p_ticket;
  if staff then
    if t.user_id <> auth.uid() then
      insert into public.notifications (user_id, type, title, body) values (t.user_id, 'support', 'Support replied', 'Re: ' || t.subject);
    end if;
  else
    insert into public.notifications (user_id, type, title, body)
      select user_id, 'support', 'New ticket reply', t.subject from public.admin_users;
  end if;
end $$;
revoke all on function public.add_ticket_message(uuid,text) from public, anon;
grant execute on function public.add_ticket_message(uuid,text) to authenticated;

create or replace function public.set_ticket_status(p_ticket uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.support_tickets;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('open','pending','resolved','closed') then raise exception 'invalid status'; end if;
  select * into t from public.support_tickets where id = p_ticket;
  if not found then raise exception 'ticket not found'; end if;
  update public.support_tickets set status = p_status where id = p_ticket;
  insert into public.notifications (user_id, type, title, body) values (t.user_id, 'support', 'Ticket status updated', t.subject || ' is now ' || p_status);
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata) values (auth.uid(), 'support.status', 'support_tickets', p_ticket::text, jsonb_build_object('status', p_status));
end $$;
revoke all on function public.set_ticket_status(uuid,text) from public, anon;
grant execute on function public.set_ticket_status(uuid,text) to authenticated;

-- 7) App releases (Android APK links managed from the admin dashboard)
create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  platform text not null default 'android' check (platform = 'android'),
  version text not null check (char_length(version) between 1 and 40),
  notes text,
  download_url text not null check (download_url ~ '^https://'),
  size_bytes bigint,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.app_releases enable row level security;
drop policy if exists app_releases_public_read on public.app_releases;
create policy app_releases_public_read on public.app_releases for select
  using (published);
drop policy if exists app_releases_admin_write on public.app_releases;
create policy app_releases_admin_write on public.app_releases for all to authenticated
  using (public.has_admin_role(array['owner','admin']))
  with check (public.has_admin_role(array['owner','admin']));

-- 8) Email verification for Vault signups only.
-- Vault signups send metadata {"yv_app":"vault"} and stay unconfirmed until the user clicks the email link.
-- Other apps on this shared project keep the old auto-confirm behaviour.
create or replace function public.auto_confirm_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'yv_app', '') = 'vault' then
    return new;
  end if;
  if new.email_confirmed_at is null then new.email_confirmed_at := now(); end if;
  return new;
end $$;

-- 9) Pricing defaults for the Business plan (editable in admin)
update public.site_settings
   set value = value || '{"business_price_label":"Contact us","business_cta_label":"Contact sales","business_features":["Unlimited team members","Shared encrypted storage","Priority support","Custom onboarding"]}'::jsonb
 where key = 'pricing' and not (value ? 'business_price_label');
