# Database checks

Runs `0002_hub.sql` against a plain local Postgres with a small stand-in for Supabase (`supabase_stub.sql`).

1. Start a Postgres 16 on port 5499 with a database called `hub`.
2. Run, in order: `supabase_stub.sql`, the accounts site's `0001_accounts.sql`, then `../migrations/0002_hub.sql`.
3. `pip install psycopg2-binary`, then `python3 test_hub.py`. It prints each check and "80 of 80 checks passed".
