"use client";
// Sample mode: a pretend Hub kept in this browser (localStorage), for testing without Supabase.
// It follows the same rules as supabase/migrations/0002_hub.sql, so what works here works live.

const KEY = "plugnet-hub-preview-v2";
const DAY = 86400000;
const listeners = new Set();
const fail = (m) => { throw new Error(m); };
const wait = (ms = 140) => new Promise((r) => setTimeout(r, ms));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const iso = (offsetDays = 0) => new Date(Date.now() + offsetDays * DAY).toISOString();
export const SAMPLE_CODE = "123456";

// ---------------------------------------------------------------- an empty Hub
// Preview mode starts with nothing in it: no made-up people, businesses or listings. Pressing
// Sign in makes this browser's one account, and everything added is kept in this browser.
// Listings go live straight away here, because there is no PlugNet staff to review them yet.
function seed() {
  return { v: 2, session: null, users: [], businesses: [], members: [], profiles: [], contacts: [], listings: [], requests: [], messages: [], reviews: [], verifications: [], reports: [], saved: [], phoneCodes: [], links: [], settings: { reviewListings: false, maxOpenRequests: 5, answerDays: 3 } };
}
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newId(prefix, db) {
  const taken = new Set(db.businesses.map((b) => b.plugnetId));
  for (;;) { const id = `${prefix}-${[...crypto.getRandomValues(new Uint8Array(6))].map((x) => ALPHABET[x % 32]).join("")}`; if (!taken.has(id)) return id; }
}

// ---------------------------------------------------------------- storage
let cache = null;
function load() {
  if (cache) return cache;
  try { const raw = localStorage.getItem(KEY); if (raw) { cache = JSON.parse(raw); return cache; } } catch {}
  cache = seed(); save(cache); return cache;
}
function save(db) { cache = db; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
function announce() { listeners.forEach((fn) => { try { fn(); } catch {} }); }

function me(db) { const u = db.users.find((x) => x.id === db.session); if (!u) fail("Sign in first."); return u; }
function roleIn(db, businessId, userId = db.session) { return db.members.find((m) => m.businessId === businessId && m.userId === userId)?.role || null; }
const isManager = (db, b) => ["owner", "admin"].includes(roleIn(db, b));
const isMember = (db, b) => Boolean(roleIn(db, b));
const isStaff = (db) => Boolean(db.users.find((u) => u.id === db.session)?.staff);
const profileOf = (db, b) => db.profiles.find((p) => p.businessId === b);

function expire(db) {
  const now = Date.now();
  db.requests.forEach((r) => { if (r.status === "open" && new Date(r.expiresAt).getTime() < now) { r.status = "expired"; r.answeredAt = new Date().toISOString(); } });
}
function refreshRating(db, b) {
  const p = profileOf(db, b); if (!p) return;
  const rs = db.reviews.filter((r) => r.toBusiness === b && r.status === "shown");
  p.ratingCount = rs.length;
  p.ratingAvg = rs.length ? Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 : null;
  p.jobsDone = db.requests.filter((r) => r.toBusiness === b && r.status === "done").length;
}
const reviewOn = (db) => db.settings.reviewListings;

// ---------------------------------------------------------------- the API (same shapes as lib/hub.js live mode)
export const sample = {
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  reset() { try { localStorage.removeItem(KEY); } catch {} cache = null; announce(); window.location.reload(); },

  async currentUser() {
    const db = load(); const u = db.users.find((x) => x.id === db.session); if (!u) return null;
    return { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, staff: Boolean(u.staff) };
  },
  // No email or password in preview: uses this browser's account, making it the first time.
  async signIn() {
    await wait(); const db = load();
    let u = db.users[0];
    if (!u) { u = { id: uid(), email: "", firstName: "", lastName: "", createdAt: new Date().toISOString() }; db.users.push(u); }
    db.session = u.id; save(db); announce();
  },
  // In preview there is no PlugNet ID site to register a business on, so it's added here.
  async addBusiness(name) {
    await wait(); const db = load(); const u = me(db); const clean = String(name || "").trim();
    if (clean.length < 2) fail("Give the business a name.");
    const b = { id: uid(), plugnetId: newId("PB", db), name: clean.slice(0, 120), owner: u.id };
    db.businesses.push(b); db.members.push({ businessId: b.id, userId: u.id, role: "owner", createdAt: new Date().toISOString() }); save(db); announce(); return b.id;
  },
  async signOut() { const db = load(); db.session = null; save(db); announce(); },

  async myBusinesses() {
    const db = load(); if (!db.session) return [];
    return db.members.filter((m) => m.userId === db.session).map((m) => {
      const b = db.businesses.find((x) => x.id === m.businessId);
      return { id: b.id, plugnetId: b.plugnetId, name: b.name, role: m.role, hub: profileOf(db, b.id) || null };
    }).sort((a, b) => a.name.localeCompare(b.name));
  },

  // -------- public
  async settings() { return { ...load().settings }; },
  async profiles() { const db = load(); return db.profiles.filter((p) => p.status === "active").map((p) => ({ ...p })); },
  async listings() {
    const db = load();
    return db.listings.filter((l) => l.status === "live" && profileOf(db, l.businessId)?.status === "active").map((l) => ({ ...l }));
  },
  async profileBySlug(slug) {
    const db = load(); const p = db.profiles.find((x) => x.slug === slug);
    if (!p || (p.status !== "active" && !isMember(db, p.businessId) && !isStaff(db))) return null;
    const own = isMember(db, p.businessId);
    return {
      profile: { ...p },
      listings: db.listings.filter((l) => l.businessId === p.businessId && (l.status === "live" || own)).map((l) => ({ ...l })),
      reviews: db.reviews.filter((r) => r.toBusiness === p.businessId && r.status === "shown").map((r) => ({ ...r, fromName: profileOf(db, r.fromBusiness)?.displayName || "A Hub member" }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  },
  async listing(id) {
    const db = load(); const l = db.listings.find((x) => x.id === id); if (!l) return null;
    const p = profileOf(db, l.businessId);
    if (!(l.status === "live" && p?.status === "active") && !isMember(db, l.businessId) && !isStaff(db)) return null;
    return { listing: { ...l }, profile: { ...p } };
  },

  // -------- your Hub profile
  async saveProfile(businessId, data) {
    await wait(); const db = load(); me(db);
    if (!isManager(db, businessId)) fail("Only owners and admins can change this business's Hub profile.");
    if (!/^[a-z0-9]([a-z0-9-]{1,58}[a-z0-9])$/.test(data.slug)) fail("The web address can use small letters, numbers and dashes (3 to 60 characters).");
    if (db.profiles.some((p) => p.slug === data.slug && p.businessId !== businessId)) fail("Another business already uses that web address. Try another.");
    const fields = { slug: data.slug, displayName: data.displayName.trim(), headline: data.headline.trim(), about: data.about.trim(), category: data.category, areas: data.areas };
    if (fields.displayName.length < 2) fail("Give your business a name.");
    if (!fields.areas.length) fail("Choose at least one area you serve.");
    let p = profileOf(db, businessId);
    if (p) { if (data.status && ["active", "hidden"].includes(data.status) && p.status !== "removed") fields.status = data.status; Object.assign(p, fields); }
    else { p = { businessId, ...fields, status: "active", phoneCheckedAt: null, verifiedAt: null, verifiedVia: null, isPlugnet: false, ratingAvg: null, ratingCount: 0, jobsDone: 0, createdAt: new Date().toISOString() }; db.profiles.push(p); }
    save(db); announce(); return { ...p };
  },
  async contacts(businessId) { const db = load(); if (!isMember(db, businessId)) return null; return { ...(db.contacts.find((c) => c.businessId === businessId) || { businessId, phone: "", whatsapp: "", email: "", website: "" }) }; },
  async saveContacts(businessId, data) {
    await wait(); const db = load();
    if (!isManager(db, businessId)) fail("Only owners and admins can change contact details.");
    if (data.website && !/^https?:\/\//i.test(data.website)) fail("Start the website with https://");
    const c = db.contacts.find((x) => x.businessId === businessId);
    const fields = { whatsapp: data.whatsapp.trim(), email: data.email.trim(), website: data.website.trim() };
    if (c) Object.assign(c, fields); else db.contacts.push({ businessId, phone: "", ...fields });
    save(db); announce();
  },
  async sendPhoneCode(businessId, phone) {
    await wait(300); const db = load();
    if (!isManager(db, businessId)) fail("Only owners and admins can check the phone number.");
    if (!/^\+?[0-9 ]{10,16}$/.test(phone.trim())) fail("Enter the number with its country code, like +234 801 234 5678.");
    db.phoneCodes = db.phoneCodes.filter((c) => c.businessId !== businessId);
    db.phoneCodes.push({ businessId, phone: phone.trim(), code: SAMPLE_CODE, tries: 0, sentAt: Date.now() }); save(db);
    return { sent: true, sampleCode: SAMPLE_CODE };
  },
  async confirmPhone(businessId, code) {
    await wait(); const db = load();
    if (!isManager(db, businessId)) fail("Only owners and admins can check the phone number.");
    const c = db.phoneCodes.find((x) => x.businessId === businessId);
    if (!c || Date.now() - c.sentAt > 15 * 60000) fail("That code has expired. Send a new one.");
    if (c.tries >= 5) fail("Too many tries. Send a new code.");
    if (String(code).trim() !== c.code) { c.tries += 1; save(db); return false; }
    profileOf(db, businessId).phoneCheckedAt = new Date().toISOString();
    const ct = db.contacts.find((x) => x.businessId === businessId);
    if (ct) ct.phone = c.phone; else db.contacts.push({ businessId, phone: c.phone, whatsapp: "", email: "", website: "" });
    db.phoneCodes = db.phoneCodes.filter((x) => x.businessId !== businessId); save(db); announce(); return true;
  },

  // -------- listings
  async myListings(businessId) { const db = load(); if (!isMember(db, businessId)) return []; return db.listings.filter((l) => l.businessId === businessId).map((l) => ({ ...l })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
  async saveListing(businessId, data, id) {
    await wait(); const db = load();
    if (!isManager(db, businessId)) fail("Only owners and admins can change listings.");
    if (!profileOf(db, businessId)) fail("Create your Hub profile first.");
    if (data.title.trim().length < 4) fail("Give the listing a title of at least 4 characters.");
    if (!data.areas.length) fail("Choose at least one area.");
    if (data.link && !/^https?:\/\//i.test(data.link)) fail("Start the link with https://");
    const fields = { kind: data.kind, title: data.title.trim(), category: data.category, areas: data.areas, priceFrom: data.priceFrom === "" || data.priceFrom === null ? null : Number(data.priceFrom), priceUnit: data.priceUnit || null, description: data.description.trim(), photos: data.photos || [], link: data.link?.trim() || null };
    if (id) {
      const l = db.listings.find((x) => x.id === id && x.businessId === businessId); if (!l) fail("Listing not found.");
      const wordsChanged = ["title", "description", "link", "priceFrom", "kind"].some((k) => l[k] !== fields[k]) || JSON.stringify(l.photos) !== JSON.stringify(fields.photos);
      Object.assign(l, fields);
      if (wordsChanged && ["live", "rejected"].includes(l.status) && reviewOn(db)) { l.status = "pending"; l.reviewNote = null; }
      save(db); announce(); return { ...l };
    }
    if (db.listings.filter((l) => l.businessId === businessId && l.status !== "archived").length >= 50) fail("A business can have up to 50 listings. Archive some first.");
    const l = { id: uid(), businessId, ...fields, status: reviewOn(db) ? "pending" : "live", reviewNote: null, createdAt: new Date().toISOString() };
    db.listings.push(l); save(db); announce(); return { ...l };
  },
  async setListingArchived(id, archived) {
    await wait(); const db = load(); const l = db.listings.find((x) => x.id === id);
    if (!l || !isManager(db, l.businessId)) fail("Listing not found.");
    if (archived) l.status = "archived"; else if (l.status === "archived") l.status = reviewOn(db) ? "pending" : "live";
    save(db); announce();
  },
  async deleteListing(id) {
    await wait(); const db = load(); const l = db.listings.find((x) => x.id === id);
    if (!l || !isManager(db, l.businessId)) fail("Listing not found.");
    db.listings = db.listings.filter((x) => x.id !== id); save(db); announce();
  },

  // -------- connect requests
  async sendRequest({ from, to, listingId, need, budget, neededBy }) {
    await wait(); const db = load(); me(db); expire(db);
    if (!isManager(db, from)) fail("Only owners and admins can send requests for this business.");
    const s = profileOf(db, from);
    if (!s) fail("Create a Hub profile for your business first.");
    if (!s.phoneCheckedAt) fail("Check your business phone number before sending requests.");
    if (s.status !== "active") fail("Your Hub profile is hidden, so it can't send requests.");
    const p = profileOf(db, to);
    if (!p || p.status !== "active") fail("That provider isn't taking requests right now.");
    if (from === to) fail("You can't send a request to your own business.");
    if (listingId && !db.listings.some((l) => l.id === listingId && l.businessId === to && l.status === "live")) fail("That listing isn't available.");
    if (need.trim().length < 10) fail("Say a little more about what you need (at least 10 characters).");
    if (neededBy && neededBy < new Date().toISOString().slice(0, 10)) fail("Choose a date from today on.");
    const open = db.requests.filter((r) => r.fromBusiness === from && r.status === "open").length;
    if (open >= db.settings.maxOpenRequests) fail(`You have ${open} open requests. Wait for answers, or cancel one, before sending another.`);
    if (db.requests.some((r) => r.fromBusiness === from && r.toBusiness === to && ["open", "accepted"].includes(r.status))) fail("You already have a request with this provider. Continue there.");
    const r = { id: uid(), fromBusiness: from, toBusiness: to, listingId: listingId || null, need: need.trim(), budget: budget?.trim() || null, neededBy: neededBy || null, status: "open", declineReason: null, createdAt: new Date().toISOString(), expiresAt: iso(db.settings.answerDays), answeredAt: null, doneAt: null, createdBy: db.session };
    db.requests.push(r); save(db); announce(); return { ...r };
  },
  async requests(businessId) {
    const db = load(); expire(db); save(db); if (!isMember(db, businessId)) return { sent: [], received: [] };
    const out = (r) => ({ ...r, fromName: profileOf(db, r.fromBusiness)?.displayName, toName: profileOf(db, r.toBusiness)?.displayName, listingTitle: db.listings.find((l) => l.id === r.listingId)?.title || null });
    const by = (a, b) => b.createdAt.localeCompare(a.createdAt);
    return { sent: db.requests.filter((r) => r.fromBusiness === businessId).map(out).sort(by), received: db.requests.filter((r) => r.toBusiness === businessId).map(out).sort(by) };
  },
  async request(id) {
    const db = load(); expire(db); save(db);
    const r = db.requests.find((x) => x.id === id);
    if (!r || !(isMember(db, r.fromBusiness) || isMember(db, r.toBusiness))) return null;
    const mySide = isMember(db, r.fromBusiness) ? r.fromBusiness : r.toBusiness;
    const other = mySide === r.fromBusiness ? r.toBusiness : r.fromBusiness;
    const contact = ["accepted", "done"].includes(r.status) ? db.contacts.find((c) => c.businessId === other) || null : null;
    return {
      request: { ...r }, mySide, other, iAsked: mySide === r.fromBusiness, canManage: isManager(db, mySide),
      from: { ...profileOf(db, r.fromBusiness) }, to: { ...profileOf(db, r.toBusiness) },
      listing: db.listings.find((l) => l.id === r.listingId) || null,
      messages: db.messages.filter((m) => m.requestId === id).map((m) => ({ ...m, mine: m.fromBusiness === mySide, authorName: db.users.find((u) => u.id === m.author)?.firstName || "" })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      reviews: db.reviews.filter((v) => v.requestId === id).map((v) => ({ ...v })),
      contact: contact ? { ...contact } : null,
    };
  },
  async answerRequest(id, accept, reason) {
    await wait(); const db = load(); expire(db);
    const r = db.requests.find((x) => x.id === id);
    if (!r || !isManager(db, r.toBusiness)) fail("Request not found.");
    if (r.status === "expired") fail("This request closed because it wasn't answered in time.");
    if (r.status !== "open") fail("This request has already been answered.");
    if (accept && !profileOf(db, r.toBusiness).phoneCheckedAt) fail("Check your business phone number before accepting requests.");
    r.status = accept ? "accepted" : "declined"; r.declineReason = accept ? null : (reason?.trim() || null); r.answeredAt = new Date().toISOString();
    save(db); announce();
  },
  async closeRequest(id, done) {
    await wait(); const db = load(); expire(db);
    const r = db.requests.find((x) => x.id === id);
    if (!r || !isManager(db, r.fromBusiness)) fail("Request not found.");
    if (done) { if (r.status !== "accepted") fail("Only accepted requests can be marked done."); r.status = "done"; r.doneAt = new Date().toISOString(); refreshRating(db, r.toBusiness); }
    else { if (r.status !== "open") fail("Only open requests can be cancelled."); r.status = "cancelled"; r.answeredAt = new Date().toISOString(); }
    save(db); announce();
  },
  async sendMessage(id, body) {
    await wait(80); const db = load(); const u = me(db);
    const r = db.requests.find((x) => x.id === id); if (!r) fail("Request not found.");
    const side = isMember(db, r.fromBusiness) ? r.fromBusiness : isMember(db, r.toBusiness) ? r.toBusiness : null;
    if (!side) fail("Request not found.");
    if (!["accepted", "done"].includes(r.status)) fail("Messages open once the provider accepts.");
    if (!body.trim()) fail("Write a message first.");
    db.messages.push({ id: uid(), requestId: id, fromBusiness: side, author: u.id, body: body.trim().slice(0, 2000), createdAt: new Date().toISOString() });
    save(db); announce();
  },
  async leaveReview(id, rating, body) {
    await wait(); const db = load(); const u = me(db);
    const r = db.requests.find((x) => x.id === id); if (!r) fail("Request not found.");
    const mine = isManager(db, r.fromBusiness) ? r.fromBusiness : isManager(db, r.toBusiness) ? r.toBusiness : null;
    if (!mine) fail("Request not found.");
    if (r.status !== "done") fail("Reviews open once the job is marked done.");
    if (!(rating >= 1 && rating <= 5)) fail("Give 1 to 5 stars.");
    if (db.reviews.some((v) => v.requestId === id && v.fromBusiness === mine)) fail("You've already reviewed this job.");
    const theirs = mine === r.fromBusiness ? r.toBusiness : r.fromBusiness;
    db.reviews.push({ id: uid(), requestId: id, fromBusiness: mine, toBusiness: theirs, rating, body: body.trim(), reply: null, repliedAt: null, status: "shown", author: u.id, createdAt: new Date().toISOString() });
    refreshRating(db, theirs); save(db); announce();
  },
  async replyReview(id, text) {
    await wait(); const db = load(); const v = db.reviews.find((x) => x.id === id);
    if (!v || !isManager(db, v.toBusiness)) fail("Review not found.");
    if (v.reply) fail("You've already replied to this review.");
    if (!text.trim()) fail("Write a reply first.");
    v.reply = text.trim(); v.repliedAt = new Date().toISOString(); save(db); announce();
  },
  async report(kind, targetId, reason, details) {
    await wait(); const db = load(); const u = me(db);
    if (db.reports.some((r) => r.targetKind === kind && r.targetId === targetId && r.reporter === u.id)) return;
    db.reports.push({ id: uid(), targetKind: kind, targetId, reason, details: details?.trim() || null, reporter: u.id, status: "open", createdAt: new Date().toISOString() });
    const recent = db.reports.filter((r) => r.targetKind === kind && r.targetId === targetId && r.status === "open" && Date.now() - new Date(r.createdAt) < 7 * DAY).length;
    if (recent >= 3) {
      if (kind === "listing") { const l = db.listings.find((x) => x.id === targetId); if (l?.status === "live") l.status = "hidden"; }
      if (kind === "profile") { const p = profileOf(db, targetId); if (p?.status === "active") p.status = "hidden"; }
    }
    save(db); announce();
  },

  // -------- verification and saved
  async verification(businessId) { const db = load(); return db.verifications.filter((v) => v.businessId === businessId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null; },
  async requestVerification(businessId, cac) {
    await wait(); const db = load();
    if (!isManager(db, businessId)) fail("Only owners and admins can ask for verification.");
    const p = profileOf(db, businessId); if (!p) fail("Create a Hub profile first.");
    if (p.verifiedAt) return "verified";
    if (!cac?.trim()) {
      if (db.links.some((l) => l.businessId === businessId && Date.now() - new Date(l.createdAt) > 90 * DAY)) { p.verifiedAt = new Date().toISOString(); p.verifiedVia = "customer"; save(db); announce(); return "verified"; }
      fail("Add your CAC number, or use a PlugNet product with this business for 3 months.");
    }
    if (!/^(RC|BN|IT)?\s?[0-9]{4,8}$/i.test(cac.trim())) fail("Enter the CAC number as it appears on your certificate, like RC 1234567 or BN 3456789.");
    if (db.verifications.some((v) => v.businessId === businessId && v.status === "pending")) fail("Your request is already with PlugNet.");
    db.verifications.push({ id: uid(), businessId, cacNumber: cac.trim().toUpperCase(), status: "pending", note: null, createdAt: new Date().toISOString() });
    save(db); announce(); return "pending";
  },
  async saved() { const db = load(); if (!db.session) return []; return db.saved.filter((s) => s.userId === db.session).map((s) => s.businessId); },
  async toggleSaved(businessId) {
    const db = load(); me(db); const has = db.saved.some((s) => s.userId === db.session && s.businessId === businessId);
    db.saved = has ? db.saved.filter((s) => !(s.userId === db.session && s.businessId === businessId)) : [...db.saved, { userId: db.session, businessId, createdAt: new Date().toISOString() }];
    save(db); announce(); return !has;
  },

  // -------- PlugNet staff
  async staffQueue() {
    const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    const name = (b) => profileOf(db, b)?.displayName || b;
    const reportTarget = (r) => r.targetKind === "listing" ? db.listings.find((l) => l.id === r.targetId)?.title : r.targetKind === "profile" ? name(r.targetId) : r.targetKind === "review" ? (db.reviews.find((v) => v.id === r.targetId)?.body || "").slice(0, 80) : (db.messages.find((m) => m.id === r.targetId)?.body || "").slice(0, 80);
    return {
      listings: db.listings.filter((l) => ["pending", "hidden"].includes(l.status)).map((l) => ({ ...l, businessName: name(l.businessId) })),
      verifications: db.verifications.filter((v) => v.status === "pending").map((v) => ({ ...v, businessName: name(v.businessId) })),
      reports: db.reports.filter((r) => r.status === "open").map((r) => ({ ...r, targetName: reportTarget(r) || "(removed)", count: db.reports.filter((x) => x.targetId === r.targetId && x.status === "open").length })),
      phones: db.profiles.filter((p) => !p.phoneCheckedAt).map((p) => ({ businessId: p.businessId, displayName: p.displayName, slug: p.slug })),
      settings: { ...db.settings },
    };
  },
  async staffReviewListing(id, approve, note) {
    await wait(); const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    const l = db.listings.find((x) => x.id === id && ["pending", "hidden", "rejected"].includes(x.status)); if (!l) fail("That listing isn't waiting for review.");
    l.status = approve ? "live" : "rejected"; l.reviewNote = note?.trim() || null; save(db); announce();
  },
  async staffDecideVerification(id, approve, note) {
    await wait(); const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    const v = db.verifications.find((x) => x.id === id && x.status === "pending"); if (!v) fail("That request has already been decided.");
    v.status = approve ? "approved" : "rejected"; v.note = note?.trim() || null;
    if (approve) { const p = profileOf(db, v.businessId); p.verifiedAt = new Date().toISOString(); p.verifiedVia = "cac"; }
    save(db); announce();
  },
  async staffMarkPhone(businessId, phone) {
    await wait(); const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    if (!phone?.trim()) fail("Enter the number you called.");
    profileOf(db, businessId).phoneCheckedAt = new Date().toISOString();
    const c = db.contacts.find((x) => x.businessId === businessId); if (c) c.phone = phone.trim(); else db.contacts.push({ businessId, phone: phone.trim(), whatsapp: "", email: "", website: "" });
    save(db); announce();
  },
  async staffCloseReport(id, action) {
    await wait(); const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    const rp = db.reports.find((x) => x.id === id); if (!rp) fail("Report not found.");
    const same = db.reports.filter((r) => r.targetKind === rp.targetKind && r.targetId === rp.targetId && r.status === "open");
    if (action === "remove") {
      if (rp.targetKind === "listing") { const l = db.listings.find((x) => x.id === rp.targetId); if (l) l.status = "hidden"; }
      if (rp.targetKind === "profile") { const p = profileOf(db, rp.targetId); if (p) p.status = "removed"; }
      if (rp.targetKind === "review") { const v = db.reviews.find((x) => x.id === rp.targetId); if (v) { v.status = "removed"; refreshRating(db, v.toBusiness); } }
      if (rp.targetKind === "message") { const m = db.messages.find((x) => x.id === rp.targetId); if (m) m.body = "[Removed by PlugNet]"; }
      same.forEach((r) => { r.status = "actioned"; });
    } else {
      same.forEach((r) => { r.status = "dismissed"; });
      if (rp.targetKind === "listing") { const l = db.listings.find((x) => x.id === rp.targetId); if (l?.status === "hidden") l.status = "live"; }
      if (rp.targetKind === "profile") { const p = profileOf(db, rp.targetId); if (p?.status === "hidden") p.status = "active"; }
    }
    save(db); announce();
  },
  async staffSaveSettings(s) {
    await wait(); const db = load(); if (!isStaff(db)) fail("PlugNet staff only.");
    db.settings = { reviewListings: Boolean(s.reviewListings), maxOpenRequests: Math.max(1, Math.min(20, Number(s.maxOpenRequests) || 5)), answerDays: Math.max(1, Math.min(14, Number(s.answerDays) || 3)) };
    save(db); announce();
  },
};
