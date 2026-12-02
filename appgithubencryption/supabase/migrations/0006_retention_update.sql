create or replace function public.files_update_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; max_days int;
begin
  select value into cfg from public.site_settings where key = 'storage';
  max_days := coalesce((cfg->>'max_retention_days')::int, 365);
  if new.owner_id <> old.owner_id or new.storage_path <> old.storage_path or new.size_bytes <> old.size_bytes then
    raise exception 'immutable fields';
  end if;
  if new.expires_at is null or new.expires_at > now() + make_interval(days => max_days) then
    new.expires_at := now() + make_interval(days => max_days);
  end if;
  return new;
end $$;
create trigger trg_files_update_guard before update on public.encrypted_files
  for each row execute function public.files_update_guard();
