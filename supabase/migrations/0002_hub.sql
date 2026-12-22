-- PlugNet Hub: businesses find the services, tools and people they need.
-- Run this in the SQL Editor of the "PlugNet Accounts" Supabase project, AFTER 0001_accounts.sql
-- (it uses that file's businesses, business_members and helper functions). Safe to run again.
--
-- What it makes:
--   hub_settings          one row of switches (review listings before they go live, open-request limit, answer window)
--   hub_staff             PlugNet people who review listings, verifications and reports
--   hub_profiles          a business's public Hub profile (one per business)
--   hub_contacts          phone, WhatsApp, email and website: hidden until a connect request is accepted
--   hub_listings          services, digital products and portfolio items
--   hub_requests          connect requests from one business to a provider
--   hub_messages          messages inside a request
--   hub_reviews           one review per side per finished job, and one public reply
--   hub_reports           reports on profiles, listings, messages and reviews
--   hub_verifications     requests for the "Verified" badge
--   hub_saved             providers a person saved
--   hub_phone_codes       codes for the phone check (only the server reads them)

create extension if not exists pgcrypto;
create schema if not exists private;

-- ---------------------------------------------------------------- switches
create table if not exists public.hub_settings (
  id boolean primary key default true check (id),
  review_listings boolean not null default true,   -- PlugNet checks each listing before it goes live (first 3 months)
  max_open_requests int not null default 5,         -- per business at a time
  answer_days int not null default 3,               -- a request closes if the provider doesn't answer in time
  updated_at timestamptz not null default now()
);
insert into public.hub_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.hub_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- the categories and areas the site offers
-- Kept as checks so bad values can't get in; change both here and in lib/catalog.js together.
create or replace function private.hub_category_ok(c text)
returns boolean language sql immutable set search_path = '' as $$
  select c in ('delivery', 'payments', 'photography', 'web-design', 'marketing', 'accounting', 'printing',
               'installation', 'training', 'themes-plugins', 'software', 'other');
$$;
create or replace function private.hub_areas_ok(a text[])
returns boolean language sql immutable set search_path = '' as $$
  select a is not null and cardinality(a) between 1 and 20 and a <@ array['lagos-all', 'ikeja', 'lekki', 'victoria-island', 'ikoyi',
    'yaba', 'surulere', 'ajah', 'festac', 'ikorodu', 'maryland', 'gbagada', 'apapa', 'oshodi', 'nationwide', 'online']::text[];
$$;

-- ---------------------------------------------------------------- tables
create table if not exists public.hub_profiles (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,58}[a-z0-9])$'),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  headline text not null default '' check (char_length(headline) <= 140),
  about text not null default '' check (char_length(about) <= 3000),
  category text not null check (private.hub_category_ok(category)),
  areas text[] not null default array['lagos-all'] check (private.hub_areas_ok(areas)),
  logo_path text,
  status text not null default 'active' check (status in ('active', 'hidden', 'removed')),
  phone_checked_at timestamptz,
  verified_at timestamptz,
  verified_via text check (verified_via in ('cac', 'customer')),
  is_plugnet boolean not null default false,
  rating_avg numeric(2,1),
  rating_count int not null default 0,
  jobs_done int not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hub_profiles_category on public.hub_profiles (category) where status = 'active';

create table if not exists public.hub_contacts (
  business_id uuid primary key references public.hub_profiles (business_id) on delete cascade,
  phone text check (phone is null or char_length(phone) <= 30),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 30),
  email text check (email is null or char_length(email) <= 200),
  website text check (website is null or website ~* '^https?://' and char_length(website) <= 300),
  updated_at timestamptz not null default now()
);

create table if not exists public.hub_listings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.hub_profiles (business_id) on delete cascade,
  kind text not null check (kind in ('service', 'digital', 'portfolio')),
  title text not null check (char_length(btrim(title)) between 4 and 100),
  category text not null check (private.hub_category_ok(category)),
  areas text[] not null default array['lagos-all'] check (private.hub_areas_ok(areas)),
  price_from int check (price_from is null or price_from between 0 and 100000000),
  price_unit text check (price_unit is null or price_unit in ('job', 'hour', 'day', 'month', 'item', 'delivery')),
  description text not null default '' check (char_length(description) <= 4000),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  link text check (link is null or link ~* '^https?://' and char_length(link) <= 300),
  status text not null default 'pending' check (status in ('pending', 'live', 'rejected', 'hidden', 'archived')),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hub_listings_business on public.hub_listings (business_id);
create index if not exists hub_listings_live on public.hub_listings (category) where status = 'live';

create table if not exists public.hub_requests (
  id uuid primary key default gen_random_uuid(),
  from_business uuid not null references public.hub_profiles (business_id) on delete cascade,
  to_business uuid not null references public.hub_profiles (business_id) on delete cascade,
  listing_id uuid references public.hub_listings (id) on delete set null,
  need text not null check (char_length(btrim(need)) between 10 and 1500),
  budget text check (budget is null or char_length(budget) <= 80),
  needed_by date,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'expired', 'cancelled', 'done')),
  decline_reason text check (decline_reason is null or char_length(decline_reason) <= 300),
  expires_at timestamptz not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  done_at timestamptz,
  check (from_business <> to_business)
);
create index if not exists hub_requests_from on public.hub_requests (from_business, status);
create index if not exists hub_requests_to on public.hub_requests (to_business, status);

create table if not exists public.hub_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.hub_requests (id) on delete cascade,
  from_business uuid not null references public.hub_profiles (business_id) on delete cascade,
  author uuid references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists hub_messages_request on public.hub_messages (request_id, created_at);

create table if not exists public.hub_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.hub_requests (id) on delete cascade,
  from_business uuid not null references public.hub_profiles (business_id) on delete cascade,
  to_business uuid not null references public.hub_profiles (business_id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1500),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_at timestamptz,
  status text not null default 'shown' check (status in ('shown', 'removed')),
  author uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (request_id, from_business)
);
create index if not exists hub_reviews_to on public.hub_reviews (to_business) where status = 'shown';

create table if not exists public.hub_reports (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('profile', 'listing', 'message', 'review')),
  target_id uuid not null,
  reason text not null check (reason in ('scam', 'fake', 'abuse', 'not-allowed', 'copied-work', 'other')),
  details text check (details is null or char_length(details) <= 1000),
  reporter uuid references auth.users (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (target_kind, target_id, reporter)
);

create table if not exists public.hub_verifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.hub_profiles (business_id) on delete cascade,
  cac_number text check (cac_number is null or cac_number ~* '^(RC|BN|IT)?\s?[0-9]{4,8}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (note is null or char_length(note) <= 500),
  requested_by uuid references auth.users (id) on delete set null,
  decided_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists hub_verifications_one_pending on public.hub_verifications (business_id) where status = 'pending';

create table if not exists public.hub_saved (
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.hub_profiles (business_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, business_id)
);

create table if not exists public.hub_phone_codes (
  business_id uuid primary key references public.hub_profiles (business_id) on delete cascade,
  phone text not null,
  code_hash text not null,
  tries int not null default 0,
  sent_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers
create or replace function private.is_hub_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.hub_staff where user_id = auth.uid());
$$;

-- Can this person act for this business in the Hub? (owner or admin)
create or replace function private.hub_manager(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.business_role(b) in ('owner', 'admin'), false);
$$;

-- Any member of the business (members can read the business's requests and messages).
create or replace function private.hub_member(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.business_role(b) is not null;
$$;

create or replace function private.hub_setting(name text)
returns int language sql stable security definer set search_path = '' as $$
  select case name when 'max_open' then max_open_requests when 'answer_days' then answer_days
                   when 'review' then review_listings::int end
  from public.hub_settings where id;
$$;

-- Requests past their answer window count as expired. Called by every request action, and
-- can be scheduled (pg_cron, hourly) so lists stay tidy.
create or replace function public.hub_expire_requests()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.hub_requests set status = 'expired', answered_at = now()
  where status = 'open' and expires_at < now();
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Keep the review summary on the profile up to date.
create or replace function private.hub_refresh_rating(b uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.hub_profiles p set
    rating_avg = (select round(avg(rating)::numeric, 1) from public.hub_reviews where to_business = b and status = 'shown'),
    rating_count = (select count(*) from public.hub_reviews where to_business = b and status = 'shown'),
    jobs_done = (select count(*) from public.hub_requests where to_business = b and status = 'done')
  where p.business_id = b;
end;
$$;

-- ---------------------------------------------------------------- guards on direct edits
-- Members edit their profile's words, category, areas and logo; the badges, counts and status
-- are only changed by the functions below (which run as the database owner) or by PlugNet staff.
create or replace function private.hub_profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_hub_staff() or current_user not in ('authenticated', 'anon') then
    new.updated_at := now(); return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'active'; new.phone_checked_at := null; new.verified_at := null; new.verified_via := null;
    new.is_plugnet := false; new.rating_avg := null; new.rating_count := 0; new.jobs_done := 0;
    new.created_by := auth.uid(); new.created_at := now();
  else
    new.business_id := old.business_id; new.phone_checked_at := old.phone_checked_at;
    new.verified_at := old.verified_at; new.verified_via := old.verified_via; new.is_plugnet := old.is_plugnet;
    new.rating_avg := old.rating_avg; new.rating_count := old.rating_count; new.jobs_done := old.jobs_done;
    new.created_by := old.created_by; new.created_at := old.created_at;
    -- A member may hide their own profile or show it again, but never undo a removal.
    if old.status = 'removed' or new.status = 'removed' then new.status := old.status; end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists hub_profiles_guard on public.hub_profiles;
create trigger hub_profiles_guard before insert or update on public.hub_profiles for each row execute function private.hub_profiles_guard();

-- New listings, and listings whose words change, wait for PlugNet while reviews are switched on.
create or replace function private.hub_listings_guard()
returns trigger language plpgsql set search_path = '' as $$
declare review boolean := private.hub_setting('review') = 1;
begin
  if private.is_hub_staff() or current_user not in ('authenticated', 'anon') then
    new.updated_at := now(); return new;
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.hub_listings l where l.business_id = new.business_id and l.status <> 'archived') >= 50 then
      raise exception 'A business can have up to 50 listings. Archive some first.' using errcode = '54000';
    end if;
    new.status := case when review then 'pending' else 'live' end;
    new.review_note := null; new.reviewed_by := null; new.reviewed_at := null;
    new.created_by := auth.uid(); new.created_at := now();
  else
    new.business_id := old.business_id; new.created_by := old.created_by; new.created_at := old.created_at;
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    if new.status is distinct from old.status then
      -- Members can archive a listing, or bring an archived one back (it goes through review again).
      if not (new.status = 'archived' or (old.status = 'archived' and new.status in ('pending', 'live'))) then
        new.status := old.status;
      end if;
      if old.status = 'archived' and new.status in ('pending', 'live') then
        new.status := case when review then 'pending' else 'live' end;
      end if;
    end if;
    if (new.title, new.description, new.photos, new.link, new.price_from, new.kind)
       is distinct from (old.title, old.description, old.photos, old.link, old.price_from, old.kind)
       and old.status in ('live', 'rejected') and review then
      new.status := 'pending'; new.review_note := null;
    end if;
    if old.status = 'hidden' and new.status <> 'archived' then new.status := 'hidden'; end if;
    new.review_note := case when new.status = 'pending' then null else old.review_note end;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists hub_listings_guard on public.hub_listings;
create trigger hub_listings_guard before insert or update on public.hub_listings for each row execute function private.hub_listings_guard();

-- Three reports in a week hide a listing (or profile) until PlugNet looks at it.
create or replace function private.hub_reports_after()
returns trigger language plpgsql security definer set search_path = '' as $$
declare recent int;
begin
  select count(*) into recent from public.hub_reports
  where target_kind = new.target_kind and target_id = new.target_id and status = 'open' and created_at > now() - interval '7 days';
  if recent >= 3 then
    if new.target_kind = 'listing' then
      update public.hub_listings set status = 'hidden' where id = new.target_id and status = 'live';
    elsif new.target_kind = 'profile' then
      update public.hub_profiles set status = 'hidden' where business_id = new.target_id and status = 'active';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists hub_reports_after on public.hub_reports;
create trigger hub_reports_after after insert on public.hub_reports for each row execute function private.hub_reports_after();

-- ---------------------------------------------------------------- row rules
alter table public.hub_settings enable row level security;
alter table public.hub_staff enable row level security;
alter table public.hub_profiles enable row level security;
alter table public.hub_contacts enable row level security;
alter table public.hub_listings enable row level security;
alter table public.hub_requests enable row level security;
alter table public.hub_messages enable row level security;
alter table public.hub_reviews enable row level security;
alter table public.hub_reports enable row level security;
alter table public.hub_verifications enable row level security;
alter table public.hub_saved enable row level security;
alter table public.hub_phone_codes enable row level security;  -- no policies: nobody reads codes directly

drop policy if exists "settings: anyone reads" on public.hub_settings;
create policy "settings: anyone reads" on public.hub_settings for select to anon, authenticated using (true);
drop policy if exists "settings: staff change" on public.hub_settings;
create policy "settings: staff change" on public.hub_settings for update to authenticated using (private.is_hub_staff()) with check (private.is_hub_staff());

drop policy if exists "staff: staff read" on public.hub_staff;
create policy "staff: staff read" on public.hub_staff for select to authenticated using (user_id = auth.uid() or private.is_hub_staff());

-- Profiles: the public sees active ones; members and staff see theirs whatever the status.
drop policy if exists "profiles: public reads active" on public.hub_profiles;
create policy "profiles: public reads active" on public.hub_profiles for select to anon, authenticated
  using (status = 'active' or private.hub_member(business_id) or private.is_hub_staff());
drop policy if exists "profiles: managers create" on public.hub_profiles;
create policy "profiles: managers create" on public.hub_profiles for insert to authenticated
  with check (private.hub_manager(business_id));
drop policy if exists "profiles: managers and staff update" on public.hub_profiles;
create policy "profiles: managers and staff update" on public.hub_profiles for update to authenticated
  using (private.hub_manager(business_id) or private.is_hub_staff()) with check (private.hub_manager(business_id) or private.is_hub_staff());

-- Contacts: only the business itself and staff. Others get them through hub_contact() after an accepted request.
drop policy if exists "contacts: own business" on public.hub_contacts;
create policy "contacts: own business" on public.hub_contacts for all to authenticated
  using (private.hub_member(business_id) or private.is_hub_staff())
  with check (private.hub_manager(business_id));

-- Listings: the public sees live ones of active profiles; the business sees all of its own.
drop policy if exists "listings: public reads live" on public.hub_listings;
create policy "listings: public reads live" on public.hub_listings for select to anon, authenticated
  using ((status = 'live' and exists (select 1 from public.hub_profiles p where p.business_id = hub_listings.business_id and p.status = 'active'))
         or private.hub_member(business_id) or private.is_hub_staff());
drop policy if exists "listings: managers add" on public.hub_listings;
create policy "listings: managers add" on public.hub_listings for insert to authenticated
  with check (private.hub_manager(business_id));
drop policy if exists "listings: managers and staff update" on public.hub_listings;
create policy "listings: managers and staff update" on public.hub_listings for update to authenticated
  using (private.hub_manager(business_id) or private.is_hub_staff()) with check (private.hub_manager(business_id) or private.is_hub_staff());
drop policy if exists "listings: managers delete" on public.hub_listings;
create policy "listings: managers delete" on public.hub_listings for delete to authenticated
  using (private.hub_manager(business_id));

-- Requests and messages: both businesses' members (and staff, for reports). Changes go through functions.
drop policy if exists "requests: both sides read" on public.hub_requests;
create policy "requests: both sides read" on public.hub_requests for select to authenticated
  using (private.hub_member(from_business) or private.hub_member(to_business) or private.is_hub_staff());
drop policy if exists "messages: both sides read" on public.hub_messages;
create policy "messages: both sides read" on public.hub_messages for select to authenticated
  using (exists (select 1 from public.hub_requests r where r.id = request_id
                 and (private.hub_member(r.from_business) or private.hub_member(r.to_business)))
         or private.is_hub_staff());

-- Reviews: shown ones are public.
drop policy if exists "reviews: public reads shown" on public.hub_reviews;
create policy "reviews: public reads shown" on public.hub_reviews for select to anon, authenticated
  using (status = 'shown' or private.is_hub_staff());

drop policy if exists "reports: own and staff" on public.hub_reports;
create policy "reports: own and staff" on public.hub_reports for select to authenticated
  using (reporter = auth.uid() or private.is_hub_staff());

drop policy if exists "verifications: own business and staff" on public.hub_verifications;
create policy "verifications: own business and staff" on public.hub_verifications for select to authenticated
  using (private.hub_member(business_id) or private.is_hub_staff());

drop policy if exists "saved: own" on public.hub_saved;
create policy "saved: own" on public.hub_saved for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.hub_settings, public.hub_staff, public.hub_profiles, public.hub_contacts, public.hub_listings,
  public.hub_requests, public.hub_messages, public.hub_reviews, public.hub_reports, public.hub_verifications,
  public.hub_saved, public.hub_phone_codes from anon, authenticated;
grant select on public.hub_settings, public.hub_profiles, public.hub_listings, public.hub_reviews to anon, authenticated;
grant select on public.hub_staff, public.hub_contacts, public.hub_requests, public.hub_messages, public.hub_reports,
  public.hub_verifications, public.hub_saved to authenticated;
grant update (review_listings, max_open_requests, answer_days) on public.hub_settings to authenticated;
grant insert (business_id, slug, display_name, headline, about, category, areas, logo_path) on public.hub_profiles to authenticated;
grant update (slug, display_name, headline, about, category, areas, logo_path, status) on public.hub_profiles to authenticated;
grant insert, update on public.hub_contacts to authenticated;
grant insert (business_id, kind, title, category, areas, price_from, price_unit, description, photos, link) on public.hub_listings to authenticated;
grant update (kind, title, category, areas, price_from, price_unit, description, photos, link, status) on public.hub_listings to authenticated;
grant delete on public.hub_listings to authenticated;
grant insert, delete on public.hub_saved to authenticated;

-- ---------------------------------------------------------------- actions for members
-- Send a connect request. The sender's business needs a Hub profile with its phone checked.
create or replace function public.hub_send_request(sender uuid, provider uuid, listing uuid, need_text text,
                                                   budget_text text default null, needed date default null)
returns public.hub_requests language plpgsql security definer set search_path = '' as $$
declare
  made public.hub_requests;
  open_count int;
  p public.hub_profiles;
  s public.hub_profiles;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.hub_manager(sender) then raise exception 'Only owners and admins can send requests for this business.' using errcode = '42501'; end if;
  perform public.hub_expire_requests();
  select * into s from public.hub_profiles where business_id = sender;
  if s.business_id is null then raise exception 'Create a Hub profile for your business first.' using errcode = 'P0002'; end if;
  if s.phone_checked_at is null then raise exception 'Check your business phone number before sending requests.' using errcode = '42501'; end if;
  if s.status <> 'active' then raise exception 'Your Hub profile is hidden, so it can''t send requests.' using errcode = '42501'; end if;
  select * into p from public.hub_profiles where business_id = provider and status = 'active';
  if p.business_id is null then raise exception 'That provider isn''t taking requests right now.' using errcode = 'P0002'; end if;
  if sender = provider then raise exception 'You can''t send a request to your own business.' using errcode = '22023'; end if;
  if listing is not null and not exists (select 1 from public.hub_listings where id = listing and business_id = provider and status = 'live') then
    raise exception 'That listing isn''t available.' using errcode = 'P0002';
  end if;
  if needed is not null and needed < current_date then raise exception 'Choose a date from today on.' using errcode = '22023'; end if;
  select count(*) into open_count from public.hub_requests where from_business = sender and status = 'open';
  if open_count >= private.hub_setting('max_open') then
    raise exception 'You have % open requests. Wait for answers, or cancel one, before sending another.', open_count using errcode = '54000';
  end if;
  if exists (select 1 from public.hub_requests where from_business = sender and to_business = provider and status in ('open', 'accepted')) then
    raise exception 'You already have a request with this provider. Continue there.' using errcode = '23505';
  end if;
  insert into public.hub_requests (from_business, to_business, listing_id, need, budget, needed_by, expires_at, created_by)
  values (sender, provider, listing, btrim(need_text), nullif(btrim(coalesce(budget_text, '')), ''), needed,
          now() + make_interval(days => private.hub_setting('answer_days')), auth.uid())
  returning * into made;
  return made;
end;
$$;

-- The provider accepts or declines. Accepting needs the provider's phone checked too.
create or replace function public.hub_answer_request(request uuid, accept boolean, reason text default null)
returns public.hub_requests language plpgsql security definer set search_path = '' as $$
declare r public.hub_requests;
begin
  perform public.hub_expire_requests();
  select * into r from public.hub_requests where id = request for update;
  if r.id is null or not private.hub_manager(r.to_business) then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status = 'expired' then raise exception 'This request closed because it wasn''t answered in time.' using errcode = '22023'; end if;
  if r.status <> 'open' then raise exception 'This request has already been answered.' using errcode = '22023'; end if;
  if accept and not exists (select 1 from public.hub_profiles where business_id = r.to_business and phone_checked_at is not null) then
    raise exception 'Check your business phone number before accepting requests.' using errcode = '42501';
  end if;
  update public.hub_requests set status = case when accept then 'accepted' else 'declined' end,
    decline_reason = case when accept then null else nullif(btrim(coalesce(reason, '')), '') end, answered_at = now()
  where id = request returning * into r;
  return r;
end;
$$;

-- The business that asked can cancel while it's open, or mark the job done once accepted.
create or replace function public.hub_close_request(request uuid, done boolean)
returns public.hub_requests language plpgsql security definer set search_path = '' as $$
declare r public.hub_requests;
begin
  perform public.hub_expire_requests();
  select * into r from public.hub_requests where id = request for update;
  if r.id is null or not private.hub_manager(r.from_business) then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if done then
    if r.status <> 'accepted' then raise exception 'Only accepted requests can be marked done.' using errcode = '22023'; end if;
    update public.hub_requests set status = 'done', done_at = now() where id = request returning * into r;
    perform private.hub_refresh_rating(r.to_business);
  else
    if r.status <> 'open' then raise exception 'Only open requests can be cancelled.' using errcode = '22023'; end if;
    update public.hub_requests set status = 'cancelled', answered_at = now() where id = request returning * into r;
  end if;
  return r;
end;
$$;

-- Messages: either side, once the request is accepted (and after it's done, for follow-ups).
create or replace function public.hub_send_message(request uuid, body_text text)
returns public.hub_messages language plpgsql security definer set search_path = '' as $$
declare r public.hub_requests; side uuid; made public.hub_messages;
begin
  select * into r from public.hub_requests where id = request;
  if r.id is null then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  side := case when private.hub_member(r.from_business) then r.from_business when private.hub_member(r.to_business) then r.to_business end;
  if side is null then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status not in ('accepted', 'done') then raise exception 'Messages open once the provider accepts.' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(body_text, ''))) = 0 then raise exception 'Write a message first.' using errcode = '22023'; end if;
  if (select count(*) from public.hub_messages where author = auth.uid() and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Slow down a little: wait a minute before sending more.' using errcode = '54000';
  end if;
  insert into public.hub_messages (request_id, from_business, author, body) values (request, side, auth.uid(), btrim(body_text)) returning * into made;
  return made;
end;
$$;

-- Contact details of the other side: only after an accepted (or done) request between the two businesses.
create or replace function public.hub_contact(other uuid)
returns table (business_id uuid, phone text, whatsapp text, email text, website text)
language sql stable security definer set search_path = '' as $$
  select c.business_id, c.phone, c.whatsapp, c.email, c.website from public.hub_contacts c
  where c.business_id = other and auth.uid() is not null and exists (
    select 1 from public.hub_requests r where r.status in ('accepted', 'done') and (
      (r.to_business = other and private.hub_member(r.from_business)) or
      (r.from_business = other and private.hub_member(r.to_business))));
$$;

-- Reviews: one from each side per finished job. Ratings are 1 to 5.
create or replace function public.hub_leave_review(request uuid, stars int, body_text text default '')
returns public.hub_reviews language plpgsql security definer set search_path = '' as $$
declare r public.hub_requests; mine uuid; theirs uuid; made public.hub_reviews;
begin
  select * into r from public.hub_requests where id = request;
  if r.id is null then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if private.hub_manager(r.from_business) then mine := r.from_business; theirs := r.to_business;
  elsif private.hub_manager(r.to_business) then mine := r.to_business; theirs := r.from_business;
  else raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status <> 'done' then raise exception 'Reviews open once the job is marked done.' using errcode = '22023'; end if;
  if stars is null or stars not between 1 and 5 then raise exception 'Give 1 to 5 stars.' using errcode = '22023'; end if;
  if exists (select 1 from public.hub_reviews where request_id = request and from_business = mine) then
    raise exception 'You''ve already reviewed this job.' using errcode = '23505';
  end if;
  insert into public.hub_reviews (request_id, from_business, to_business, rating, body, author)
  values (request, mine, theirs, stars, btrim(coalesce(body_text, '')), auth.uid()) returning * into made;
  perform private.hub_refresh_rating(theirs);
  return made;
end;
$$;

-- The reviewed business can reply once, in public.
create or replace function public.hub_reply_review(review uuid, reply_text text)
returns public.hub_reviews language plpgsql security definer set search_path = '' as $$
declare v public.hub_reviews;
begin
  select * into v from public.hub_reviews where id = review for update;
  if v.id is null or not private.hub_manager(v.to_business) then raise exception 'Review not found.' using errcode = 'P0002'; end if;
  if v.reply is not null then raise exception 'You''ve already replied to this review.' using errcode = '23505'; end if;
  if char_length(btrim(coalesce(reply_text, ''))) = 0 then raise exception 'Write a reply first.' using errcode = '22023'; end if;
  update public.hub_reviews set reply = btrim(reply_text), replied_at = now() where id = review returning * into v;
  return v;
end;
$$;

-- Report anything. Each person reports a thing once.
create or replace function public.hub_report(kind text, target uuid, why text, more text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare made uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to report.' using errcode = '42501'; end if;
  insert into public.hub_reports (target_kind, target_id, reason, details, reporter)
  values (kind, target, why, nullif(btrim(coalesce(more, '')), ''), auth.uid())
  on conflict (target_kind, target_id, reporter) do nothing
  returning id into made;
  return made;
end;
$$;

-- Ask for the "Verified" badge: a CAC number for PlugNet to check, or none to use the
-- "PlugNet customer for 3 months" route, which is checked straight away.
create or replace function public.hub_request_verification(business uuid, cac text default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not private.hub_manager(business) then raise exception 'Only owners and admins can ask for verification.' using errcode = '42501'; end if;
  if not exists (select 1 from public.hub_profiles where business_id = business) then raise exception 'Create a Hub profile first.' using errcode = 'P0002'; end if;
  if exists (select 1 from public.hub_profiles where business_id = business and verified_at is not null) then return 'verified'; end if;
  if nullif(btrim(coalesce(cac, '')), '') is null then
    if exists (select 1 from public.product_links where business_id = business and product in ('flowbase', 'pulsenet', 'aset')
               and created_at < now() - interval '90 days') then
      update public.hub_profiles set verified_at = now(), verified_via = 'customer' where business_id = business;
      return 'verified';
    end if;
    raise exception 'Add your CAC number, or use a PlugNet product with this business for 3 months.' using errcode = '22023';
  end if;
  if exists (select 1 from public.hub_verifications where business_id = business and status = 'pending') then
    raise exception 'Your request is already with PlugNet.' using errcode = '23505';
  end if;
  insert into public.hub_verifications (business_id, cac_number, requested_by) values (business, upper(btrim(cac)), auth.uid());
  return 'pending';
end;
$$;

-- Phone check. In this first version PlugNet staff mark a number as checked after calling it
-- (hub_staff_mark_phone below). When an SMS provider is connected, a server route calls
-- hub_store_phone_code (service role only) and the member enters the code with hub_confirm_phone.
create or replace function public.hub_store_phone_code(business uuid, phone_number text, code text)
returns void language sql security definer set search_path = '' as $$
  insert into public.hub_phone_codes (business_id, phone, code_hash, tries, sent_at)
  values (business, phone_number, extensions.crypt(code, extensions.gen_salt('bf')), 0, now())
  on conflict (business_id) do update set phone = excluded.phone, code_hash = excluded.code_hash, tries = 0, sent_at = now();
$$;
create or replace function public.hub_confirm_phone(business uuid, code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare c public.hub_phone_codes;
begin
  if not private.hub_manager(business) then raise exception 'Only owners and admins can check the phone number.' using errcode = '42501'; end if;
  select * into c from public.hub_phone_codes where business_id = business for update;
  if c.business_id is null or c.sent_at < now() - interval '15 minutes' then raise exception 'That code has expired. Send a new one.' using errcode = '22023'; end if;
  if c.tries >= 5 then raise exception 'Too many tries. Send a new code.' using errcode = '54000'; end if;
  if c.code_hash <> extensions.crypt(btrim(code), c.code_hash) then
    update public.hub_phone_codes set tries = tries + 1 where business_id = business;
    return false;
  end if;
  update public.hub_profiles set phone_checked_at = now() where business_id = business;
  insert into public.hub_contacts (business_id, phone) values (business, c.phone)
    on conflict (business_id) do update set phone = excluded.phone, updated_at = now();
  delete from public.hub_phone_codes where business_id = business;
  return true;
end;
$$;

-- ---------------------------------------------------------------- actions for PlugNet staff
create or replace function public.hub_staff_review_listing(listing uuid, approve boolean, note text default null)
returns public.hub_listings language plpgsql security definer set search_path = '' as $$
declare l public.hub_listings;
begin
  if not private.is_hub_staff() then raise exception 'PlugNet staff only.' using errcode = '42501'; end if;
  update public.hub_listings set status = case when approve then 'live' else 'rejected' end,
    review_note = nullif(btrim(coalesce(note, '')), ''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = listing and status in ('pending', 'hidden', 'rejected') returning * into l;
  if l.id is null then raise exception 'That listing isn''t waiting for review.' using errcode = 'P0002'; end if;
  return l;
end;
$$;

create or replace function public.hub_staff_decide_verification(verification uuid, approve boolean, note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.hub_verifications;
begin
  if not private.is_hub_staff() then raise exception 'PlugNet staff only.' using errcode = '42501'; end if;
  update public.hub_verifications set status = case when approve then 'approved' else 'rejected' end,
    note = nullif(btrim(coalesce(hub_staff_decide_verification.note, '')), ''), decided_by = auth.uid(), decided_at = now()
  where id = verification and status = 'pending' returning * into v;
  if v.id is null then raise exception 'That request has already been decided.' using errcode = 'P0002'; end if;
  if approve then update public.hub_profiles set verified_at = now(), verified_via = 'cac' where business_id = v.business_id; end if;
end;
$$;

create or replace function public.hub_staff_mark_phone(business uuid, phone_number text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_hub_staff() then raise exception 'PlugNet staff only.' using errcode = '42501'; end if;
  update public.hub_profiles set phone_checked_at = now() where business_id = business;
  insert into public.hub_contacts (business_id, phone) values (business, phone_number)
    on conflict (business_id) do update set phone = excluded.phone, updated_at = now();
end;
$$;

-- Close a report: hide or remove the thing, or dismiss the report (and put a hidden listing back).
create or replace function public.hub_staff_close_report(report uuid, action text)
returns void language plpgsql security definer set search_path = '' as $$
declare rp public.hub_reports;
begin
  if not private.is_hub_staff() then raise exception 'PlugNet staff only.' using errcode = '42501'; end if;
  if action not in ('remove', 'dismiss') then raise exception 'Choose remove or dismiss.' using errcode = '22023'; end if;
  select * into rp from public.hub_reports where id = report;
  if rp.id is null then raise exception 'Report not found.' using errcode = 'P0002'; end if;
  if action = 'remove' then
    if rp.target_kind = 'listing' then update public.hub_listings set status = 'hidden' where id = rp.target_id;
    elsif rp.target_kind = 'profile' then update public.hub_profiles set status = 'removed' where business_id = rp.target_id;
    elsif rp.target_kind = 'review' then
      update public.hub_reviews set status = 'removed' where id = rp.target_id;
      perform private.hub_refresh_rating((select to_business from public.hub_reviews where id = rp.target_id));
    elsif rp.target_kind = 'message' then update public.hub_messages set body = '[Removed by PlugNet]' where id = rp.target_id;
    end if;
    update public.hub_reports set status = 'actioned' where target_kind = rp.target_kind and target_id = rp.target_id and status = 'open';
  else
    update public.hub_reports set status = 'dismissed' where target_kind = rp.target_kind and target_id = rp.target_id and status = 'open';
    if rp.target_kind = 'listing' then update public.hub_listings set status = 'live' where id = rp.target_id and status = 'hidden'; end if;
    if rp.target_kind = 'profile' then update public.hub_profiles set status = 'active' where business_id = rp.target_id and status = 'hidden'; end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------- who may call what
revoke execute on all functions in schema public from public, anon;
grant execute on function public.hub_send_request(uuid, uuid, uuid, text, text, date), public.hub_answer_request(uuid, boolean, text),
  public.hub_close_request(uuid, boolean), public.hub_send_message(uuid, text), public.hub_contact(uuid),
  public.hub_leave_review(uuid, int, text), public.hub_reply_review(uuid, text), public.hub_report(text, uuid, text, text),
  public.hub_request_verification(uuid, text), public.hub_confirm_phone(uuid, text), public.hub_expire_requests(),
  public.hub_staff_review_listing(uuid, boolean, text), public.hub_staff_decide_verification(uuid, boolean, text),
  public.hub_staff_mark_phone(uuid, text), public.hub_staff_close_report(uuid, text) to authenticated;
-- Only the server (service role) stores phone codes.
revoke execute on function public.hub_store_phone_code(uuid, text, text) from authenticated;
-- The accounts functions from 0001 keep their own grants (re-granted here because of the line above).
grant execute on function public.register_business(text), public.add_business_member(uuid, text, text),
  public.set_business_role(uuid, uuid, text), public.transfer_business(uuid, uuid),
  public.remove_business_member(uuid, uuid), public.link_product(uuid, text, text, text),
  public.lookup_plugnet_id(text) to authenticated;
grant execute on function private.is_hub_staff(), private.hub_manager(uuid), private.hub_member(uuid),
  private.hub_category_ok(text), private.hub_areas_ok(text[]), private.hub_setting(text) to anon, authenticated;
revoke execute on function private.hub_refresh_rating(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- pictures
-- hub/<business id>/… in the same public "pictures" bucket as account photos and logos.
drop policy if exists "pictures: hub listing photos" on storage.objects;
create policy "pictures: hub listing photos" on storage.objects for all to authenticated
  using (bucket_id = 'pictures' and (storage.foldername(name))[1] = 'hub' and private.hub_manager(((storage.foldername(name))[2])::uuid))
  with check (bucket_id = 'pictures' and (storage.foldername(name))[1] = 'hub' and private.hub_manager(((storage.foldername(name))[2])::uuid));

-- ---------------------------------------------------------------- PlugNet staff
-- After running this file, add yourself as Hub staff (put your own sign-in email in):
--   insert into public.hub_staff (user_id) select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
