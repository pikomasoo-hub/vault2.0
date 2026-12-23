# YungAdz Vault v2 upgrade

This branch (`upgrade/saas-v2`) extends the existing app in `appgithubencryption/`. It does not rebuild the crypto.
The `YVLT v1` format and browser-side encryption are unchanged.

## What changed

### Database (Supabase project `oqsxkluezymjxmitpver`, public schema only)
Applied migration: `vault_v2_upgrade` (file: `appgithubencryption/supabase/migrations/0007_upgrade_v2.sql`).
All changes are add-only. The `predicta` schema, its tables, functions and triggers were not touched.

- `profiles`: optional `username` (unique, case-insensitive) and `avatar_url`.
- New `folders` table with owner-only RLS.
- `encrypted_files`: `folder_id`, `mime_type`, `trashed_at`.
- `share_links`: `label`, `access_count`, `last_accessed_at`. `get_share` now counts accesses and blocks shares of trashed files.
- `payment_submissions`: `plan` (default `lifetime`).
- New `support_tickets` and `support_messages` tables with RLS.
- New functions (security definer, authenticated only): `create_ticket`, `add_ticket_message`, `set_ticket_status`.
- New `app_releases` table (public can read published rows, owner/admin can write).
- `auto_confirm_email()` now skips users whose metadata has `yv_app = "vault"`. Vault signups must confirm their email. Other apps on the shared project keep auto-confirm.
- `site_settings.pricing` got Business plan text fields (defaults: "Contact us", editable in admin).

### Auth (email verification)
- Auth config `uri_allow_list` now includes `https://yungadz-vault.vercel.app/auth/callback`, `https://yungadz-vault.vercel.app/**` and `http://localhost:3000/**`. `site_url` was left unchanged so Predicta is not affected.
- Registration sends `options.data.yv_app = "vault"`, so the database trigger does not auto-confirm Vault accounts.
- `/auth/callback` handles both `code` and `token_hash` + `type` links (confirmation and password reset).
- Login page has a "Resend confirmation email" form when the error says the email is not confirmed.
- Note: the project still uses Supabase's built-in email sender (very low hourly limit). For real traffic, connect custom SMTP (for example Resend) in Supabase Dashboard -> Authentication -> SMTP Settings. The project needs a verified sending domain for that.

### Web app
- New premium home page, pricing page with Free / Lifetime premium / Business ("Contact us"), footer, header with notification count.
- New `/download` page (shows an APK button only when a real published release exists).
- Dashboard: sidebar layout, overview cards, notifications page (mark read / mark all read), support tickets (open, reply, view status), profile page (display name, username, password).
- Files: search, folders, move, rename, trash / restore / delete forever, expiry, share links with label and access count, revoke.
- Admin: support ticket inbox and reply/status controls, Android releases manager, richer overview with open ticket count and recent activity, pricing editor with Business fields.
- Server-side daily free encryption limit is unchanged (`/api/usage`).
- Crypto code (`src/lib/crypto/*`) and the `YVLT v1` format were not changed.

### Android
- `appgithubencryption/capacitor.config.ts`: Capacitor wrapper that loads `https://yungadz-vault.vercel.app`.
- `.github/workflows/android-apk.yml`: builds a debug APK in GitHub Actions and uploads it to the `android-latest` GitHub Release as `yungadz-vault.apk`.
- After the workflow succeeds, open Admin -> Android releases and add the release:
  - URL: `https://github.com/pikomasoo-hub/vault2.0/releases/download/android-latest/yungadz-vault.apk`
  - Version: e.g. `1.0.0`
- `apk-site/index.html`: a separate static APK download site. Deploy it as its own Vercel project (root directory `apk-site`); it checks the GitHub Release API and only shows Download when the APK asset exists.

## Checks run

- `npx tsx scripts/crypto-test.mts` (crypto format unchanged)
- `npm run build` in `appgithubencryption/`

## Before production deploy (owner action)

1. Review and merge `upgrade/saas-v2` into `main`. Vercel `yungadz-vault` deploys from `main` with root directory `appgithubencryption`. No new environment variables are needed.
2. Run the GitHub Actions workflow "Build Android APK" and add the release link in Admin -> Android releases.
3. Optional: connect custom SMTP in Supabase for reliable verification emails.
4. Optional: deploy `apk-site/` as a separate Vercel project.
