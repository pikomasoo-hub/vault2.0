# Quick deploy (2 steps)
1. Unzip, open a terminal in the `vault` folder.
2. Run `sh deploy.sh` (log in to Vercel when the browser opens). That's it.

Or: push this folder's contents to GitHub and import the repo in Vercel.
The database is already set up. The Vercel project `yungadz-vault` already holds the environment variables.

# YungAdz Vault

Browser-side file encryption (AES-256-GCM, PBKDF2-SHA256, chunked, in a Web Worker) with a free daily limit,
one-time lifetime premium by manual bank transfer, encrypted cloud storage + share links, and an admin CMS.

## Setup
1. `npm install`
2. Supabase: run `supabase/migrations/0001..0006` in order (SQL editor). In 0004 replace the `app_secrets` hash with
   `printf %s "$VISITOR_COOKIE_SECRET" | sha256sum`.
3. Copy `.env.example` to `.env.local` and fill it in. No service-role key is needed: server work uses
   security-definer SQL functions guarded by RLS and the server secret.
4. `npm run dev`, or import the repo into Vercel and set the same env vars.
5. Register your account, then run once: `select public.bootstrap_owner('you@example.com');` (fails if an admin exists).
6. Open /admin and edit everything from there.

## Notes
- Supabase Auth: for real visitors turn off "Confirm email" or connect a custom SMTP provider, otherwise
  confirmation and reset emails are limited by Supabase's default sender.
- `npx tsx scripts/crypto-test.mts` runs the encryption format tests.
- Limits of the free-usage check: encryption runs in the browser, so the daily limit is enforced when a visitor
  claims an encryption (server-side, cookie + IP hash), not inside the cipher itself.
