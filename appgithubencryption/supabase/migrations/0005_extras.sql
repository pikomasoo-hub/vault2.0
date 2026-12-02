-- Payment account details are not public; signed-in users fetch them through this function.
create or replace function public.get_payment_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select value from public.site_settings where key = 'payment_account' and auth.uid() is not null;
$$;
revoke all on function public.get_payment_account() from public, anon;
grant execute on function public.get_payment_account() to authenticated;

-- Owner-only: grant an admin role to an existing account.
create or replace function public.add_admin(p_email text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.has_admin_role(array['owner']) then raise exception 'owner only'; end if;
  if p_role not in ('admin','support') then raise exception 'invalid role'; end if;
  select id into uid from public.profiles where lower(email) = lower(p_email);
  if uid is null then raise exception 'no account with that email'; end if;
  insert into public.admin_users (user_id, role, created_by) values (uid, p_role, auth.uid())
    on conflict (user_id) do update set role = excluded.role;
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), 'admin.grant', 'admin_users', uid::text, jsonb_build_object('role', p_role));
end $$;
revoke all on function public.add_admin(text,text) from public, anon;
grant execute on function public.add_admin(text,text) to authenticated;

create or replace function public.remove_admin(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_role(array['owner']) then raise exception 'owner only'; end if;
  if p_user = auth.uid() then raise exception 'you cannot remove yourself'; end if;
  delete from public.admin_users where user_id = p_user and role <> 'owner';
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'admin.revoke', 'admin_users', p_user::text);
end $$;
revoke all on function public.remove_admin(uuid) from public, anon;
grant execute on function public.remove_admin(uuid) to authenticated;

create policy "admin delete encrypted objects" on storage.objects for delete to authenticated
  using (bucket_id = 'encrypted-files' and public.is_admin());

insert into public.site_settings (key, value, is_public) values
 ('encryption', '{"iterations":600000,"min_password_length":10}', true)
on conflict (key) do nothing;
update public.site_settings set value = value || '{"layout":"left"}'::jsonb where key = 'hero' and not (value ? 'layout');

insert into public.site_content (slug, title, body_md) values
 ('security','Security','How we protect your files, and the limits of that protection.

## What we do
- Files are encrypted in your browser with AES-256-GCM before anything is uploaded.
- Keys are derived from your password with PBKDF2-HMAC-SHA256 and a random salt.
- Every encrypted file is authenticated, so modifications are detected.

## What we cannot promise
No system is completely unhackable. Strong passwords and careful handling on your own devices matter as much as our design.'),
 ('legal','Legal','Additional legal documents and notices appear here. The administrator can edit this page.')
on conflict (slug) do nothing;

update public.site_content set body_md = 'By using this service you agree to these terms.

## The service
YungAdz Agency provides tools to encrypt and decrypt files in your browser, and optional encrypted cloud storage and sharing for premium users.

## Your responsibilities
- Keep your encryption passwords safe. We do not store them and cannot recover them.
- Only encrypt and store files you have the right to handle. Do not use the service for unlawful content.
- Keep your account credentials private.

## Passwords and lost files
Encryption passwords never reach our servers. If you lose a password, the file cannot be decrypted by you or by us.

## Free use
Visitors receive a limited number of free encryptions per day. The limit and reset time may change.

## Premium access
Premium is a one-time lifetime payment, made by bank transfer and activated only after an administrator verifies it. It is not a subscription and is never charged again automatically. Premium covers the features listed on the pricing page at the time of purchase and later additions the owner chooses to include.

## Storage and retention
Premium files are stored encrypted until their expiry date or until you delete them. Storage limits and retention periods are set by the administrator and may change.

## No guarantee
We work to keep the service secure and available, but we do not promise it is unhackable or uninterrupted. The service is provided as is, to the extent the law allows.

## Contact
See the contact page for how to reach us.' where slug = 'terms';

update public.site_content set body_md = 'This policy explains what we collect and how files and payments are handled.

## How encryption works
Your file is encrypted in your browser using AES-256-GCM, with a key derived from your password. The original file and your password are never sent to our servers.

## What we collect
- Account details: email address and a hashed password managed by our authentication provider.
- Anonymous free-use tracking: a random visitor identifier in a secure cookie and a keyed hash of your IP address, used only to enforce the daily limit and prevent abuse.
- Payment submissions: your email, transaction reference, amount, date, and an optional receipt image.
- Encrypted files you choose to store, with their size and expiry.

## What we cannot access
We cannot read the contents or names of your files, and we cannot recover your password.

## How files are stored
Premium encrypted files are kept in private storage. Access uses short-lived signed links. Share links are unguessable and still require the recipient to know the password.

## How payment verification works
Payments are made by bank transfer. An administrator compares your submission with the bank record and approves or rejects it. Premium is never unlocked automatically.

## Deleting your files
You can delete stored files at any time from your dashboard. Deleted files are removed from storage.

## Retention
Encrypted files expire according to the retention policy shown in your dashboard. Payment records and audit logs are kept for accounting and security.

## Your responsibilities
Keep your passwords and devices secure.' where slug = 'privacy';

update public.site_content set body_md = '[{"q":"Do you see my files or password?","a":"No. Files are encrypted in your browser and your password never leaves it."},{"q":"What if I forget my password?","a":"We cannot recover it. Without the password, the file cannot be decrypted."},{"q":"How does the free limit work?","a":"Visitors get one free encryption per day. Decryption is always free."},{"q":"How do I get premium?","a":"Pay once by bank transfer, submit your reference, and an administrator verifies it."}]' where slug = 'faq';
