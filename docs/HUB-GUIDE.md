# The Hub guide

The Hub is where businesses find the services, tools and people they need, and providers find businesses that need them.
It goes live with real accounts after Supabase Pro (planned for 4 January 2027). Until then it runs in preview mode:
no made-up data, Sign in is one button with no details, you add your business on the Hub itself, listings go live
without review, and everything is kept in that browser only (`NEXT_PUBLIC_PLUGNET_SAMPLE=1` on Vercel).

## The decisions it follows (all approved 20 December 2026)
| Decision | Choice |
|---|---|
| First group | Lagos online stores and the providers they need: delivery, payments setup, photography, web and design |
| Who lists | Anyone with a PlugNet account and a phone check; PlugNet checks each listing for the first 3 months |
| Profiles belong to | A business (PB- ID); someone working alone registers as a one-person business |
| Contact details | Hidden until a provider accepts a connect request |
| Money | The two sides pay each other directly; paying through the Hub and a 10% commission come after the payment gateway |
| Charging | Free until about 300 active profiles, then optional featured listings |
| Verified badge | CAC number checked by PlugNet, or 3 months as a PlugNet product customer |
| Where it lives | hub.plugnetwebenterprise.com.ng, sharing the PlugNet Accounts Supabase project |
| PlugNet Themes | Listed with "Request this" and live demo links; paid by transfer until the gateway |

## Pages
Everything except the landing page, how it works, rules and sign-in sits inside the dashboard frame (`components/AppShell.js`): a side menu with the business card and My Hub links, a top bar with search, Plug AI and requests, and on phones a top bar, bottom tabs and a round Plug AI button.

| Page | Who | What it does |
|---|---|---|
| `/` | Everyone | Landing page: floating providers, search, category chips, the gallery strip, featured carousel, how it works, Plug AI, "list your business" |
| `/discover` | Everyone | The dashboard home: a feed of what businesses offer (tabs: for you, verified, new, digital, past work), Plug AI card, suggestions, categories |
| `/gallery` | Everyone | Featured providers, then everyone's work drifting past in rows (or as a grid); filter by category |
| `/plug-ai` | Everyone | Plug AI chat, marked Coming soon. Every question gets an honest "not open yet" reply until Plug AI is connected |
| `/search` | Everyone | Services or providers, filtered by service, area, price, type and "verified only" |
| `/p/<name>` | Everyone | A business's profile: badges, services, past work, reviews. Report button |
| `/l/<id>` | Everyone | A listing: photos, price, areas, live demo link, "Send a connect request" |
| `/how-it-works`, `/rules` | Everyone | How requests work, what costs what, and the Hub rules |
| `/login` | Everyone | Sign in with the PlugNet account (email or Google) |
| `/request/new` | Members | Send a connect request (needs a Hub profile and a phone check) |
| `/me` | Members | Overview: setup steps, requests waiting, rating |
| `/me/profile` | Owners, admins | Hub profile, contact details, phone check, Verified badge |
| `/me/listings` | Members | Add, edit, archive and delete listings, and see PlugNet's notes |
| `/me/requests` | Members | Received and sent requests; each one has messages, contacts, done and reviews |
| `/me/saved` | Members | Providers you saved |
| `/staff` | PlugNet staff | Listings to check, verification, phone checks, reports, settings |

## The rules the database enforces
- A business creates one Hub profile; only its owner or admins change it. Badges, ratings and counts can't be edited by members.
- Listings start as "waiting for PlugNet" while checking is on. Changing the words, price, link or photos of a live listing sends it back for a check; changing only the areas doesn't.
- Sending and accepting requests both need the business's phone checked.
- Up to 5 open requests per business, one open request per provider, and 3 days to answer (all changeable on the Staff page).
- Contacts are shared both ways only after a request is accepted. Messages open at the same time.
- Only the business that asked marks the job done. Then each side can review once, and the reviewed business can reply once.
- Three different people reporting a listing in a week hide it until staff look. Staff can hide or remove, or dismiss and restore.
- Verification: a CAC number goes to staff to check on the CAC public search; a business that has used Flowbase, PulseNet or A-set for 90 days is verified straight away.

These are tested: `supabase/tests/test_hub.py` runs 80 checks against a local copy of the database.

## What comes later
- "Find a provider" inside Flowbase (after Flowbase is connected to the PlugNet account).
- Paying through the Hub with held payment and the 10% commission (after the payment gateway).
- Featured listings, job posts that providers answer, Plug AI matching, and cities after Lagos.

## Change log
| Date | Change |
|---|---|
| 20 Dec 2026 | First build: database (0002_hub.sql, 80 checks), the site in sample mode (39 browser checks on desktop and phone), setup guide |
| 22 Dec 2026 | Redesign: landing page, dashboard frame, Discover, Gallery and Plug AI pages, profile cover band; all pages kept their addresses and features (42 browser checks on desktop and phone) |
| 22 Dec 2026 | Preview mode starts empty: one-button sign-in, add your business on the Hub, no sample businesses (22 browser checks) |
| 22 Dec 2026 | Landing page shows the design's example people, work and featured businesses while a preview Hub is empty (lib/examples.js; never in live mode). Fixed "keepyour" in the phone headline |
