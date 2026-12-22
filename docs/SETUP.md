# Setting up the Hub (after Supabase Pro is paid, planned for 4 January)

The Hub uses the **PlugNet Accounts** Supabase project, so do the accounts setup first
(`plugnet-accounts/docs/SETUP.md`). Nothing here is live until step 6. Keep every key out of chat and out of git.

## 1. Run the Hub database file
SQL Editor > New query > paste all of `supabase/migrations/0002_hub.sql` > Run. It needs `0001_accounts.sql`
to have run first, and it's safe to run again. It makes the Hub tables (profiles, contacts, listings, requests,
messages, reviews, reports, verification, saved providers, settings) and the rules that protect them.

## 2. Make yourself Hub staff
In the same SQL Editor, put **your own sign-in email** in and run:

```sql
insert into public.hub_staff (user_id) select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
```
Staff see the **Staff** button in the Hub header: listings to check, verification requests, phone checks, reports and settings.

## 3. Close old requests on a schedule (optional, recommended)
Requests close by themselves whenever anyone opens their requests, but a schedule keeps lists tidy.
Database > Extensions > turn on **pg_cron**, then run:

```sql
select cron.schedule('hub-expire-requests', '0 * * * *', $$select public.hub_expire_requests()$$);
```

## 4. Sign-in settings for the Hub's address
Authentication > URL Configuration > **Redirect URLs**: add `https://hub.plugnetwebenterprise.com.ng/auth/callback`
and, for testing on your computer, `http://localhost:3306/auth/callback`. (Leave the Site URL as the accounts site.)

## 5. Texted phone codes (optional)
Without this, the Hub tells people PlugNet will call to check their number, and staff mark it checked on the Staff page.
To text codes instead, open a **Termii** account (termii.com), register the sender ID **PlugNet**, and add these to
Vercel as **server-only** variables (not `NEXT_PUBLIC_`):
- `SUPABASE_SERVICE_ROLE_KEY` (Supabase > Settings > API Keys > secret key)
- `TERMII_API_KEY`
- `TERMII_SENDER_ID` = `PlugNet`

## 6. Deploy on Vercel
1. Push this folder to a new GitHub repository (for example `obinyan/plugnet-hub`), then import it in Vercel.
2. Environment variables (Production and Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (the same two as the accounts site), `NEXT_PUBLIC_ACCOUNTS_URL` = `https://accounts.plugnetwebenterprise.com.ng`,
   plus the step 5 ones if you use texted codes.
3. Settings > Domains: add `hub.plugnetwebenterprise.com.ng`, then add the CNAME record Vercel shows at your domain host.

## 7. Fill PlugNet's own section
Sign in, register **PlugNet Web Enterprise** as a business on the accounts site if it isn't already, create its Hub
profile, and add the theme listings with their live demo links (`https://plugnetwebenterprise.com.ng/demos/velora/`
and so on). Then, in SQL, mark it as PlugNet's own (this shows the PlugNet badge and the "From PlugNet" section):

```sql
update public.hub_profiles set is_plugnet = true where slug = 'plugnet';
```
Approve its listings on the Staff page and verify it.

## 8. Check it works
Use two accounts (or ask a friend): create two businesses, give each a Hub profile, check both phones, add a listing,
approve it as staff, send a request from one to the other, accept it, message, mark it done and review it.

## Testing on your computer without Supabase
With no `.env.local`, `npm run dev` runs in **sample mode**: made-up Lagos businesses kept in your browser only,
nothing connects anywhere. Open http://localhost:3306. On the sign-in page, pick a sample person:
Ada (needs help), Tunde (offers delivery), Emmanuel (PlugNet staff) or Kemi (new, no Hub profile yet).
The sample phone code is `123456`.
