# Deploy (2 minutes)

The Vercel project "yungadz-vault" already exists with all environment variables set, and the Supabase database is ready.

## Option A: GitHub (works from a phone)
Upload every file in this folder (package.json must be at the repo root) to https://github.com/pikomasoo-hub/Vault-
then import that repo in Vercel (or ask Claude to link it).

## Option B: Vercel CLI (laptop)
    npm i -g vercel
    vercel login
    vercel --prod
This folder includes .vercel/project.json, so it deploys straight into the existing project.

Sign in at /login with the owner email, then change the temporary password under /admin > Admin accounts.
