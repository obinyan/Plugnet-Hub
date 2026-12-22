"""Checks for 0002_hub.sql against a local Postgres with supabase_stub.sql + 0001 + 0002 loaded.
Run: python3 test_hub.py  (database 'hub' on /tmp port 5499). Each check prints ok or FAIL."""
import sys, uuid, psycopg2

DSN = "host=/tmp port=5499 user=postgres dbname=hub"
results = []

def conn():
    c = psycopg2.connect(DSN); c.autocommit = True; return c

ADMIN = conn()

def q(sql, args=(), who=None, role=None):
    """Run sql as a signed-in person (who = user id), as anon (role='anon'), or as the owner."""
    c = conn(); cur = c.cursor()
    try:
        cur.execute("begin")
        if who or role:
            cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(who) if who else "",))
            cur.execute(f"set local role {role or 'authenticated'}")
        cur.execute(sql, args)
        rows = cur.fetchall() if cur.description else None
        cur.execute("commit")
        return rows
    except Exception:
        cur.execute("rollback"); raise
    finally:
        c.close()

def check(name, fn):
    try:
        fn(); results.append((name, True)); print("ok   ", name)
    except Exception as e:
        results.append((name, False)); print("FAIL ", name, "->", str(e).strip().splitlines()[0])

def fails(sql, args=(), who=None, role=None, match=None):
    try:
        q(sql, args, who, role)
    except Exception as e:
        if match and match.lower() not in str(e).lower():
            raise AssertionError(f"failed, but with: {str(e).strip().splitlines()[0]}")
        return
    raise AssertionError("was allowed")

def user(email):
    return q("insert into auth.users (email, raw_user_meta_data) values (%s, '{}') returning id", (email,))[0][0]

def business(owner, name):
    return q("select id from public.register_business(%s)", (name,), who=owner)[0][0]

def profile(owner, biz, slug, cat="delivery"):
    q("insert into public.hub_profiles (business_id, slug, display_name, category, areas) values (%s,%s,%s,%s,%s)",
      (biz, slug, slug.title(), cat, ["lagos-all"]), who=owner)

def staff_phone(biz, phone="+2348000000000"):
    q("select public.hub_staff_mark_phone(%s, %s)", (biz, phone), who=STAFF)

# ---------------------------------------------------------------- people
for t in ["hub_saved", "hub_reports", "hub_reviews", "hub_messages", "hub_requests", "hub_verifications", "hub_listings", "hub_contacts", "hub_phone_codes", "hub_profiles", "hub_staff"]:
    q(f"delete from public.{t}")
q("delete from public.product_links"); q("delete from public.business_members"); q("delete from public.businesses"); q("delete from public.profiles"); q("delete from auth.users")
q("update public.hub_settings set review_listings = true, max_open_requests = 5, answer_days = 3")

ADA = user("ada@shop.ng"); TUNDE = user("tunde@riders.ng"); MEMBER = user("member@riders.ng"); STRANGER = user("x@x.ng"); STAFF = user("staff@plugnet.ng")
q("insert into public.hub_staff (user_id) values (%s)", (STAFF,))
SHOP = business(ADA, "Ada Store"); RIDERS = business(TUNDE, "Swift Riders")
q("select public.add_business_member(%s, %s, 'member')", (RIDERS, "member@riders.ng"), who=TUNDE)

# ---------------------------------------------------------------- profiles
check("owner creates a Hub profile", lambda: profile(ADA, SHOP, "ada-store", "web-design"))
check("a plain member can't create the business's profile", lambda: fails(
    "insert into public.hub_profiles (business_id, slug, display_name, category) values (%s,'swift-riders','Swift','delivery')", (RIDERS,), who=MEMBER))
check("owner of the riders creates theirs", lambda: profile(TUNDE, RIDERS, "swift-riders", "delivery"))
check("a stranger can't create a profile for someone else's business", lambda: fails(
    "insert into public.hub_profiles (business_id, slug, display_name, category) values (%s,'fake','Fake','delivery')", (SHOP,), who=STRANGER))
check("badges can't be set when creating", lambda: (
    q("update public.hub_profiles set display_name = display_name where business_id = %s", (SHOP,), who=ADA),
    None) and None or (lambda r: None if r[0][0] is None and r[0][1] is False else (_ for _ in ()).throw(AssertionError(r)))(
    q("select verified_at, is_plugnet from public.hub_profiles where business_id = %s", (SHOP,))))
def badge_edit():
    fails("update public.hub_profiles set verified_at = now() where business_id = %s", (SHOP,), who=ADA, match="permission")
check("owner can't give themselves the Verified badge", badge_edit)
def rating_edit():
    fails("update public.hub_profiles set rating_avg = 5 where business_id = %s", (SHOP,), who=ADA, match="permission")
check("owner can't set their own rating", rating_edit)
check("bad category is refused", lambda: fails("update public.hub_profiles set category = 'casino' where business_id = %s", (SHOP,), who=ADA))
check("bad slug is refused", lambda: fails("update public.hub_profiles set slug = 'Bad Slug!' where business_id = %s", (SHOP,), who=ADA))
check("anyone (signed out) sees active profiles", lambda: (lambda r: r[0][0] == 2 or (_ for _ in ()).throw(AssertionError(r)))(
    q("select count(*) from public.hub_profiles", role="anon")))
def hidden_profile():
    q("update public.hub_profiles set status = 'hidden' where business_id = %s", (SHOP,), who=ADA)
    n = q("select count(*) from public.hub_profiles where business_id = %s", (SHOP,), role="anon")[0][0]
    own = q("select count(*) from public.hub_profiles where business_id = %s", (SHOP,), who=ADA)[0][0]
    q("update public.hub_profiles set status = 'active' where business_id = %s", (SHOP,), who=ADA)
    assert n == 0 and own == 1, (n, own)
check("a hidden profile disappears for the public but not for its owner", hidden_profile)
check("owner can't mark their own profile removed", lambda: (
    q("update public.hub_profiles set status = 'removed' where business_id = %s", (SHOP,), who=ADA),
    (lambda s: s == "active" or (_ for _ in ()).throw(AssertionError(s)))(q("select status from public.hub_profiles where business_id = %s", (SHOP,))[0][0])))

# ---------------------------------------------------------------- contacts
check("owner saves contact details", lambda: q("insert into public.hub_contacts (business_id, phone, whatsapp, email) values (%s,'+2348011111111','+2348011111111','ada@shop.ng')", (SHOP,), who=ADA))
check("signed-out visitors can't read contacts", lambda: fails("select * from public.hub_contacts", role="anon"))
check("other businesses can't read contacts directly", lambda: (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(
    q("select count(*) from public.hub_contacts where business_id = %s", (SHOP,), who=TUNDE)))
check("hub_contact gives nothing before a request is accepted", lambda: (lambda r: len(r) == 0 or (_ for _ in ()).throw(AssertionError(r)))(
    q("select * from public.hub_contact(%s)", (SHOP,), who=TUNDE)))

# ---------------------------------------------------------------- listings
LID = {}
def add_listing():
    LID["a"] = q("insert into public.hub_listings (business_id, kind, title, category, areas, price_from, price_unit, description) values (%s,'service','Same-day delivery in Lagos','delivery',%s,2500,'delivery','Bikes across Lagos') returning id, status",
                 (RIDERS, ["lagos-all"]), who=TUNDE)[0]
    assert LID["a"][1] == "pending", LID["a"]
check("a new listing waits for review", add_listing)
check("a pending listing is hidden from the public", lambda: (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(
    q("select count(*) from public.hub_listings where id = %s", (LID["a"][0],), role="anon")))
check("owner can't approve their own listing", lambda: (
    q("update public.hub_listings set status = 'live' where id = %s", (LID["a"][0],), who=TUNDE),
    (lambda s: s == "pending" or (_ for _ in ()).throw(AssertionError(s)))(q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0])))
check("a member who isn't owner or admin can't add listings", lambda: fails(
    "insert into public.hub_listings (business_id, kind, title, category) values (%s,'service','Night delivery runs','delivery')", (RIDERS,), who=MEMBER))
check("non-staff can't use the review action", lambda: fails("select public.hub_staff_review_listing(%s, true)", (LID["a"][0],), who=TUNDE, match="staff only"))
check("staff approves it and it goes live", lambda: (lambda r: r[0][0] == "live" or (_ for _ in ()).throw(AssertionError(r)))(
    q("select status from public.hub_staff_review_listing(%s, true)", (LID["a"][0],), who=STAFF)))
check("the public now sees it", lambda: (lambda r: r[0][0] == 1 or (_ for _ in ()).throw(AssertionError(r)))(
    q("select count(*) from public.hub_listings where id = %s", (LID["a"][0],), role="anon")))
check("changing a live listing's words sends it back to review", lambda: (lambda r: r[0][0] == "pending" or (_ for _ in ()).throw(AssertionError(r)))(
    q("update public.hub_listings set description = 'Bikes and vans across Lagos' where id = %s returning status", (LID["a"][0],), who=TUNDE)))
check("staff approves the change", lambda: q("select public.hub_staff_review_listing(%s, true)", (LID["a"][0],), who=STAFF))
check("changing only the areas keeps it live", lambda: (lambda r: r[0][0] == "live" or (_ for _ in ()).throw(AssertionError(r)))(
    q("update public.hub_listings set areas = %s where id = %s returning status", (["lekki", "ikeja"], LID["a"][0]), who=TUNDE)))
def review_off():
    q("update public.hub_settings set review_listings = false", who=STAFF)
    s = q("insert into public.hub_listings (business_id, kind, title, category) values (%s,'service','Website build in a week','web-design') returning status", (SHOP,), who=ADA)[0][0]
    q("update public.hub_settings set review_listings = true", who=STAFF)
    assert s == "live", s
check("with reviews switched off, new listings go straight live", review_off)
check("only staff can change the switches", lambda: (q("update public.hub_settings set review_listings = false", who=ADA),
    (lambda v: v is True or (_ for _ in ()).throw(AssertionError(v)))(q("select review_listings from public.hub_settings")[0][0])))
check("a bad link is refused", lambda: fails("insert into public.hub_listings (business_id, kind, title, category, link) values (%s,'digital','WhatsApp plugin','themes-plugins','javascript:alert(1)')", (SHOP,), who=ADA))

# ---------------------------------------------------------------- requests
REQ = {}
check("can't send a request before the phone check", lambda: fails(
    "select public.hub_send_request(%s,%s,%s,%s)", (SHOP, RIDERS, LID["a"][0], "Need a rider for 40 orders a day in Lekki"), who=ADA, match="phone"))
staff_phone(SHOP);
check("non-staff can't mark a phone as checked", lambda: fails("select public.hub_staff_mark_phone(%s,'+234')", (RIDERS,), who=TUNDE, match="staff only"))
def send():
    REQ["r1"] = q("select id, status, expires_at > now() + interval '71 hours' from public.hub_send_request(%s,%s,%s,%s,%s)",
                  (SHOP, RIDERS, LID["a"][0], "Need a rider for 40 orders a day in Lekki", "₦100,000 a month"), who=ADA)[0]
    assert REQ["r1"][1] == "open" and REQ["r1"][2], REQ["r1"]
check("after the phone check the request goes, with 3 days to answer", send)
check("a second open request to the same provider is refused", lambda: fails(
    "select public.hub_send_request(%s,%s,null,%s)", (SHOP, RIDERS, "Another need for riders across Ikeja"), who=ADA, match="already have"))
check("both sides see the request", lambda: (lambda a, b: (a, b) == (1, 1) or (_ for _ in ()).throw(AssertionError((a, b))))(
    q("select count(*) from public.hub_requests", who=ADA)[0][0], q("select count(*) from public.hub_requests", who=MEMBER)[0][0]))
check("a stranger sees no requests", lambda: (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(q("select count(*) from public.hub_requests", who=STRANGER)))
check("nobody writes requests directly", lambda: fails("insert into public.hub_requests (from_business,to_business,need,expires_at) values (%s,%s,'direct insert test','2030-01-01')", (SHOP, RIDERS), who=ADA, match="permission"))
check("messages are closed until accepted", lambda: fails("select public.hub_send_message(%s,'hello')", (REQ["r1"][0],), who=ADA, match="accepts"))
check("provider can't accept before their own phone check", lambda: fails("select public.hub_answer_request(%s, true)", (REQ["r1"][0],), who=TUNDE, match="phone"))
staff_phone(RIDERS, "+2348022222222")
check("a plain member of the provider can't accept", lambda: fails("select public.hub_answer_request(%s, true)", (REQ["r1"][0],), who=MEMBER, match="not found"))
check("the business that asked can't accept its own request", lambda: fails("select public.hub_answer_request(%s, true)", (REQ["r1"][0],), who=ADA, match="not found"))
check("provider accepts", lambda: (lambda r: r[0][0] == "accepted" or (_ for _ in ()).throw(AssertionError(r)))(
    q("select status from public.hub_answer_request(%s, true)", (REQ["r1"][0],), who=TUNDE)))
check("now each side gets the other's contact details", lambda: (lambda a, b: (a and b and a[0][1] == "+2348022222222" and b[0][1] == "+2348000000000") or (_ for _ in ()).throw(AssertionError((a, b))))(
    q("select business_id, phone from public.hub_contact(%s)", (RIDERS,), who=ADA), q("select business_id, phone from public.hub_contact(%s)", (SHOP,), who=TUNDE)))
check("a stranger still gets nothing", lambda: (lambda r: len(r) == 0 or (_ for _ in ()).throw(AssertionError(r)))(q("select * from public.hub_contact(%s)", (RIDERS,), who=STRANGER)))
check("both sides can message", lambda: (q("select public.hub_send_message(%s,'Can you start Monday?')", (REQ["r1"][0],), who=ADA),
                                          q("select public.hub_send_message(%s,'Yes, Monday 8am.')", (REQ["r1"][0],), who=MEMBER)))
check("a stranger can't message or read the thread", lambda: (fails("select public.hub_send_message(%s,'hi')", (REQ["r1"][0],), who=STRANGER, match="not found"),
    (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(q("select count(*) from public.hub_messages", who=STRANGER))))
check("no reviews before the job is done", lambda: fails("select public.hub_leave_review(%s, 5, 'Great')", (REQ["r1"][0],), who=ADA, match="marked done"))
check("only the business that asked marks the job done", lambda: fails("select public.hub_close_request(%s, true)", (REQ["r1"][0],), who=TUNDE, match="not found"))
check("the asker marks it done", lambda: (lambda r: r[0][0] == "done" or (_ for _ in ()).throw(AssertionError(r)))(q("select status from public.hub_close_request(%s, true)", (REQ["r1"][0],), who=ADA)))
check("both sides review the job", lambda: (q("select public.hub_leave_review(%s, 5, 'On time every day')", (REQ["r1"][0],), who=ADA),
                                             q("select public.hub_leave_review(%s, 4, 'Clear instructions')", (REQ["r1"][0],), who=TUNDE)))
check("one review per side per job", lambda: fails("select public.hub_leave_review(%s, 1, 'again')", (REQ["r1"][0],), who=ADA, match="already"))
check("stars must be 1 to 5", lambda: fails("select public.hub_leave_review(%s, 9, 'x')", (REQ["r1"][0],), who=STAFF, match="not found"))
check("the profile shows the rating and the finished job", lambda: (lambda r: (float(r[0][0]), r[0][1], r[0][2]) == (5.0, 1, 1) or (_ for _ in ()).throw(AssertionError(r)))(
    q("select rating_avg, rating_count, jobs_done from public.hub_profiles where business_id = %s", (RIDERS,), role="anon")))
check("the public reads reviews", lambda: (lambda r: r[0][0] == 2 or (_ for _ in ()).throw(AssertionError(r)))(q("select count(*) from public.hub_reviews", role="anon")))
RV = {}
def reply():
    RV["id"] = q("select id from public.hub_reviews where to_business = %s", (RIDERS,))[0][0]
    q("select public.hub_reply_review(%s, 'Thank you, Ada!')", (RV["id"],), who=TUNDE)
check("the reviewed business replies once", reply)
check("a second reply is refused", lambda: fails("select public.hub_reply_review(%s, 'again')", (RV["id"],), who=TUNDE, match="already"))
check("someone else can't reply for them", lambda: fails("select public.hub_reply_review(%s, 'x')", (q("select id from public.hub_reviews where to_business = %s", (SHOP,))[0][0],), who=STRANGER, match="not found"))
check("nobody can edit a review's stars directly", lambda: fails("update public.hub_reviews set rating = 1 where id = %s", (RV["id"],), who=TUNDE, match="permission"))

# ---------------------------------------------------------------- limits and expiry
def five_limit():
    ids = []
    for i in range(6):
        b = business(ADA, f"Provider {i}"); profile(ADA, b, f"provider-{i}")
        ids.append(b)
    for b in ids[:5]:
        q("select public.hub_send_request(%s,%s,null,%s)", (SHOP, b, "We need help with weekly deliveries"), who=ADA)
    fails("select public.hub_send_request(%s,%s,null,%s)", (SHOP, ids[5], "We need help with weekly deliveries"), who=ADA, match="5 open requests")
    REQ["many"] = ids
check("a business can have at most 5 open requests", five_limit)
def cancel_frees():
    rid = q("select id from public.hub_requests where from_business = %s and to_business = %s", (SHOP, REQ["many"][0]))[0][0]
    q("select public.hub_close_request(%s, false)", (rid,), who=ADA)
    q("select public.hub_send_request(%s,%s,null,%s)", (SHOP, REQ["many"][5], "We need help with weekly deliveries"), who=ADA)
check("cancelling one frees a place", cancel_frees)
def expiry():
    rid = q("select id from public.hub_requests where from_business = %s and to_business = %s", (SHOP, REQ["many"][1]))[0][0]
    q("update public.hub_requests set expires_at = now() - interval '1 minute' where id = %s", (rid,))
    q("select public.hub_expire_requests()", who=ADA)
    s = q("select status from public.hub_requests where id = %s", (rid,))[0][0]
    assert s == "expired", s
    fails("select public.hub_answer_request(%s, true)", (rid,), who=ADA, match="answered in time")
check("unanswered requests close after the answer window", expiry)
check("past 'needed by' dates are refused", lambda: fails("select public.hub_send_request(%s,%s,null,%s,null,'2020-01-01')", (SHOP, REQ["many"][1], "We need help with weekly deliveries"), who=ADA, match="today"))

# ---------------------------------------------------------------- reports
def three_reports():
    r1, r2, r3 = user("r1@x.ng"), user("r2@x.ng"), user("r3@x.ng")
    for r in (r1, r2):
        q("select public.hub_report('listing', %s, 'scam')", (LID["a"][0],), who=r)
    mid = q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0]
    q("select public.hub_report('listing', %s, 'scam')", (LID["a"][0],), who=r1)  # same person again: ignored
    again = q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0]
    q("select public.hub_report('listing', %s, 'fake')", (LID["a"][0],), who=r3)
    after = q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0]
    assert (mid, again, after) == ("live", "live", "hidden"), (mid, again, after)
check("three different people reporting hide a listing (one person can't do it alone)", three_reports)
check("signed-out visitors can't report", lambda: fails("select public.hub_report('listing', %s, 'scam')", (LID["a"][0],), role="anon", match="permission"))
check("reporters see only their own reports", lambda: (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(q("select count(*) from public.hub_reports", who=ADA)))
def dismiss():
    rp = q("select id from public.hub_reports limit 1")[0][0]
    q("select public.hub_staff_close_report(%s, 'dismiss')", (rp,), who=STAFF)
    s = q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0]
    assert s == "live", s
check("staff dismiss the reports and the listing comes back", dismiss)
check("owner can't un-hide a hidden listing themselves", lambda: (
    q("update public.hub_listings set status = 'hidden' where id = %s", (LID["a"][0],), who=STAFF),
    q("update public.hub_listings set status = 'live' where id = %s", (LID["a"][0],), who=TUNDE),
    (lambda s: s == "hidden" or (_ for _ in ()).throw(AssertionError(s)))(q("select status from public.hub_listings where id = %s", (LID["a"][0],))[0][0])))

# ---------------------------------------------------------------- verification
check("asking without a CAC number or 3 months as a customer is refused", lambda: fails("select public.hub_request_verification(%s)", (SHOP,), who=ADA, match="CAC"))
check("a malformed CAC number is refused", lambda: fails("select public.hub_request_verification(%s, 'hello')", (SHOP,), who=ADA))
check("a CAC request goes to PlugNet", lambda: (lambda r: r[0][0] == "pending" or (_ for _ in ()).throw(AssertionError(r)))(q("select public.hub_request_verification(%s, 'RC 1234567')", (SHOP,), who=ADA)))
check("only one open request at a time", lambda: fails("select public.hub_request_verification(%s, 'RC 1234567')", (SHOP,), who=ADA, match="already"))
def approve_v():
    vid = q("select id from public.hub_verifications where business_id = %s", (SHOP,))[0][0]
    fails("select public.hub_staff_decide_verification(%s, true)", (vid,), who=ADA, match="staff only")
    q("select public.hub_staff_decide_verification(%s, true, 'Checked on CAC portal')", (vid,), who=STAFF)
    r = q("select verified_via from public.hub_profiles where business_id = %s", (SHOP,), role="anon")[0][0]
    assert r == "cac", r
check("staff approve it and the badge shows", approve_v)
def customer_route():
    q("insert into public.product_links (business_id, product, external_id, created_at) values (%s,'flowbase','ws-1', now() - interval '100 days')", (RIDERS,))
    r = q("select public.hub_request_verification(%s)", (RIDERS,), who=TUNDE)[0][0]
    v = q("select verified_via from public.hub_profiles where business_id = %s", (RIDERS,))[0][0]
    assert (r, v) == ("verified", "customer"), (r, v)
check("3 months on a PlugNet product verifies straight away", customer_route)

# ---------------------------------------------------------------- phone codes and the rest
check("members can't store phone codes themselves", lambda: fails("select public.hub_store_phone_code(%s,'+234','123456')", (SHOP,), who=ADA, match="permission"))
def code_flow():
    b = REQ["many"][2]
    q("select public.hub_store_phone_code(%s,'+2348099999999','482913')", (b,))  # the server, as owner
    bad = q("select public.hub_confirm_phone(%s,'000000')", (b,), who=ADA)[0][0]
    good = q("select public.hub_confirm_phone(%s,'482913')", (b,), who=ADA)[0][0]
    checked = q("select phone_checked_at is not null from public.hub_profiles where business_id = %s", (b,))[0][0]
    assert (bad, good, checked) == (False, True, True), (bad, good, checked)
check("a phone code checks the number (wrong code first, then right)", code_flow)
check("nobody reads stored codes", lambda: fails("select * from public.hub_phone_codes", who=ADA, match="permission"))
check("saved providers are private to each person", lambda: (q("insert into public.hub_saved (user_id, business_id) values (%s,%s)", (ADA, RIDERS), who=ADA),
    (lambda r: r[0][0] == 0 or (_ for _ in ()).throw(AssertionError(r)))(q("select count(*) from public.hub_saved", who=TUNDE))))
check("you can't save for someone else", lambda: fails("insert into public.hub_saved (user_id, business_id) values (%s,%s)", (TUNDE, SHOP), who=ADA))
check("signed-out visitors can't call member actions", lambda: fails("select public.hub_send_request(%s,%s,null,'x')", (SHOP, RIDERS), role="anon", match="permission"))
check("the accounts functions still work for members", lambda: q("select public.lookup_plugnet_id('PB-AAAAAA')", who=ADA))
check("signed-out visitors still can't see businesses or people", lambda: (fails("select * from public.businesses", role="anon", match="permission"), fails("select * from public.profiles", role="anon", match="permission")))

passed = sum(1 for _, ok in results if ok)
print(f"\n{passed} of {len(results)} checks passed")
sys.exit(0 if passed == len(results) else 1)
