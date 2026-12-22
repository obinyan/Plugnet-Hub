# The Hub

Businesses find the services, tools and people they need; providers find businesses that need them.
Next.js 15, signing in with the PlugNet account (the PlugNet Accounts Supabase project).

- **Try it:** `npm install`, then `npm run dev` and open http://localhost:3306. With no `.env.local` it runs in
  sample mode: made-up Lagos businesses kept in your browser, nothing connects anywhere.
- **Database:** `supabase/migrations/0002_hub.sql` (run after the accounts site's `0001_accounts.sql`).
- **Tests:** `supabase/tests/test_hub.py` (80 database checks against a local Postgres).
- **Going live:** `docs/SETUP.md`. **How it works:** `docs/HUB-GUIDE.md`.

Keys: only the Supabase URL and publishable key are public (`NEXT_PUBLIC_`). The service role key and the Termii key
are server-only and optional (texted phone codes).
