#!/bin/sh
# One command deploy: sh deploy.sh   (needs Node 18+; opens a browser once to log in to Vercel)
set -e
npx --yes vercel@latest link --yes --project yungadz-vault
npx --yes vercel@latest deploy --prod
