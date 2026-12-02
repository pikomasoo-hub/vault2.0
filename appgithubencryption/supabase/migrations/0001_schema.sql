-- YungAdz Vault - Phase 1 schema
create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- admin users & roles
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','support')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
create or replace function public.has_admin_role(roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and role = any(roles));
$$;

-- anonymous visitor usage (service role only)
create table public.visitor_usage (
  id bigint generated always as identity primary key,
  visitor_id text not null,
  ip_hash text,
  usage_date date not null,
  uses int not null default 0 check (uses >= 0),
  created_at timestamptz not null default now(),
  unique (visitor_id, usage_date)
);
create index on public.visitor_usage (ip_hash, usage_date);

-- payments
create table public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (position('@' in email) > 1),
  reference text not null check (char_length(reference) between 4 and 100),
  amount_paid numeric(12,2) not null check (amount_paid > 0),
  paid_on date not null,
  receipt_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  rejection_reason text,
  internal_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index uq_payment_reference_live on public.payment_submissions (lower(reference))
  where status <> 'rejected';
create index on public.payment_submissions (status, created_at desc);
create index on public.payment_submissions (user_id);
create trigger trg_payments_updated before update on public.payment_submissions
  for each row execute function public.set_updated_at();

create table public.payment_events (
  id bigint generated always as identity primary key,
  payment_id uuid not null references public.payment_submissions(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null check (action in ('submitted','approved','rejected','note_added')),
  note text,
  created_at timestamptz not null default now()
);
create index on public.payment_events (payment_id, created_at);

-- premium access (unique user_id = no duplicate activation)
create table public.premium_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  payment_id uuid unique references public.payment_submissions(id),
  activated_by uuid references auth.users(id),
  activated_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- encrypted files & share links
create table public.encrypted_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  display_name text,
  size_bytes bigint not null check (size_bytes > 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.encrypted_files (owner_id, created_at desc);
create index on public.encrypted_files (expires_at) where expires_at is not null;

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.encrypted_files(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.share_links (file_id);

-- CMS
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create trigger trg_settings_updated before update on public.site_settings
  for each row execute function public.set_updated_at();

create table public.site_content (
  slug text primary key,
  title text not null,
  body_md text not null default '',
  published boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create trigger trg_content_updated before update on public.site_content
  for each row execute function public.set_updated_at();

create table public.theme_settings (
  mode text primary key check (mode in ('draft','published')),
  config jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- notifications & audit
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, read_at, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (created_at desc);
create index on public.audit_logs (entity, entity_id);

create or replace function public.block_audit_mutation() returns trigger
language plpgsql as $$ begin raise exception 'audit_logs is append-only'; end $$;
create trigger trg_audit_immutable before update or delete on public.audit_logs
  for each row execute function public.block_audit_mutation();
