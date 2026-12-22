"use client";
// Everything the pages ask for goes through here. With Supabase settings it talks to the PlugNet
// Accounts project (the Hub's tables from 0002_hub.sql); without them it uses lib/sample.js.
import { SAMPLE_MODE } from "@/lib/config";
import { getClient } from "@/lib/supabase/client";
import { sample } from "@/lib/sample";

function sb() {
  const c = getClient();
  if (!c) throw new Error("The Hub isn't set up yet. Please try again later.");
  return c;
}

/** Plain-English messages for the errors people actually meet. */
export function friendly(error) {
  const text = String(error?.message || error || "");
  if (/invalid login credentials/i.test(text)) return "That email and password don't match.";
  if (/email not confirmed/i.test(text)) return "Confirm your email first. We sent you a link when you signed up.";
  if (/duplicate key.*slug/i.test(text)) return "Another business already uses that web address. Try another.";
  if (/row-level security|permission denied/i.test(text)) return "You don't have permission to do that.";
  if (/failed to fetch|network/i.test(text)) return "Can't reach PlugNet right now. Check your connection and try again.";
  if (/jwt|session/i.test(text) && /expired|missing|invalid/i.test(text)) return "You've been signed out. Sign in again.";
  if (/check constraint/i.test(text)) return "Something in the form isn't allowed. Check the fields and try again.";
  return text || "Something went wrong. Please try again.";
}
async function must(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(friendly(error));
  return data;
}

// ---------------------------------------------------------------- row shapes (database → page)
const toProfile = (p) => p && ({
  businessId: p.business_id, slug: p.slug, displayName: p.display_name, headline: p.headline, about: p.about, category: p.category,
  areas: p.areas || [], logoUrl: p.logo_path ? picture(p.logo_path) : null, status: p.status, phoneCheckedAt: p.phone_checked_at,
  verifiedAt: p.verified_at, verifiedVia: p.verified_via, isPlugnet: p.is_plugnet, ratingAvg: p.rating_avg === null ? null : Number(p.rating_avg),
  ratingCount: p.rating_count, jobsDone: p.jobs_done, createdAt: p.created_at,
});
const toListing = (l) => l && ({
  id: l.id, businessId: l.business_id, kind: l.kind, title: l.title, category: l.category, areas: l.areas || [], priceFrom: l.price_from,
  priceUnit: l.price_unit, description: l.description, photos: (l.photos || []).map((x) => (x.startsWith("/") || x.startsWith("http") ? x : picture(x))),
  photoPaths: l.photos || [], link: l.link, status: l.status, reviewNote: l.review_note, createdAt: l.created_at,
});
const toRequest = (r) => r && ({
  id: r.id, fromBusiness: r.from_business, toBusiness: r.to_business, listingId: r.listing_id, need: r.need, budget: r.budget, neededBy: r.needed_by,
  status: r.status, declineReason: r.decline_reason, createdAt: r.created_at, expiresAt: r.expires_at, answeredAt: r.answered_at, doneAt: r.done_at,
});
const toReview = (v) => v && ({ id: v.id, requestId: v.request_id, fromBusiness: v.from_business, toBusiness: v.to_business, rating: v.rating, body: v.body, reply: v.reply, repliedAt: v.replied_at, status: v.status, createdAt: v.created_at });
const picture = (path) => sb().storage.from("pictures").getPublicUrl(path).data.publicUrl;

/** Shrink a picture so its longest side is at most `max` px, as a JPEG. Returns { blob, dataUrl }. */
export async function shrinkImage(file, max = 1200) {
  if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error("Choose a PNG, JPG or WebP picture.");
  if (file.size > 10 * 1024 * 1024) throw new Error("That picture is too big. Choose one under 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error("That picture couldn't be opened.")); i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return { blob, dataUrl };
  } finally { URL.revokeObjectURL(url); }
}

// ---------------------------------------------------------------- sign-in (the PlugNet account)
export function onAuthChange(fn) {
  if (SAMPLE_MODE) return sample.onChange(fn);
  const c = getClient(); if (!c) return () => {};
  const { data } = c.auth.onAuthStateChange(() => fn());
  return () => data.subscription.unsubscribe();
}
export async function currentUser() {
  if (SAMPLE_MODE) return sample.currentUser();
  const c = getClient(); if (!c) return null;
  const { data } = await c.auth.getUser(); const u = data?.user; if (!u) return null;
  const [{ data: prof }, { data: staff }] = await Promise.all([
    c.from("profiles").select("first_name, last_name").eq("id", u.id).maybeSingle(),
    c.from("hub_staff").select("user_id").eq("user_id", u.id).maybeSingle(),
  ]);
  return { id: u.id, email: u.email, firstName: prof?.first_name || "", lastName: prof?.last_name || "", staff: Boolean(staff) };
}
export async function addPreviewBusiness(name) { return sample.addBusiness(name); }

export async function signIn(email, password) {
  if (SAMPLE_MODE) return sample.signIn(email, password);
  return must(sb().auth.signInWithPassword({ email: email.trim(), password }));
}
export async function signInWithGoogle(next = "/me") {
  if (SAMPLE_MODE) return sample.signIn();
  return must(sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } }));
}
export async function signOut() {
  if (SAMPLE_MODE) return sample.signOut();
  await sb().auth.signOut();
}

export async function myBusinesses() {
  if (SAMPLE_MODE) return sample.myBusinesses();
  const c = sb(); const { data: auth } = await c.auth.getUser(); if (!auth?.user) return [];
  const rows = await must(c.from("business_members").select("role, businesses(id, plugnet_id, name)").eq("user_id", auth.user.id));
  const ids = rows.map((r) => r.businesses.id);
  const hubs = ids.length ? await must(c.from("hub_profiles").select("*").in("business_id", ids)) : [];
  return rows.map((r) => ({ id: r.businesses.id, plugnetId: r.businesses.plugnet_id, name: r.businesses.name, role: r.role, hub: toProfile(hubs.find((h) => h.business_id === r.businesses.id)) || null }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------- public pages
export async function getSettings() {
  if (SAMPLE_MODE) return sample.settings();
  const s = await must(sb().from("hub_settings").select("*").maybeSingle());
  return { reviewListings: s?.review_listings ?? true, maxOpenRequests: s?.max_open_requests ?? 5, answerDays: s?.answer_days ?? 3 };
}
export async function allProfiles() {
  if (SAMPLE_MODE) return sample.profiles();
  return (await must(sb().from("hub_profiles").select("*").eq("status", "active").limit(1000))).map(toProfile);
}
export async function allListings() {
  if (SAMPLE_MODE) return sample.listings();
  return (await must(sb().from("hub_listings").select("*").eq("status", "live").order("created_at", { ascending: false }).limit(2000))).map(toListing);
}
export async function profileBySlug(slug) {
  if (SAMPLE_MODE) return sample.profileBySlug(slug);
  const c = sb();
  const p = await must(c.from("hub_profiles").select("*").eq("slug", slug).maybeSingle());
  if (!p) return null;
  const [listings, reviews] = await Promise.all([
    must(c.from("hub_listings").select("*").eq("business_id", p.business_id).order("created_at", { ascending: false })),
    must(c.from("hub_reviews").select("*").eq("to_business", p.business_id).eq("status", "shown").order("created_at", { ascending: false })),
  ]);
  const names = await namesFor(reviews.map((r) => r.from_business));
  return { profile: toProfile(p), listings: listings.map(toListing), reviews: reviews.map((r) => ({ ...toReview(r), fromName: names[r.from_business] || "A Hub member" })) };
}
async function namesFor(ids) {
  const unique = [...new Set(ids)]; if (!unique.length) return {};
  const rows = await must(sb().from("hub_profiles").select("business_id, display_name").in("business_id", unique));
  return Object.fromEntries(rows.map((r) => [r.business_id, r.display_name]));
}
export async function getListing(id) {
  if (SAMPLE_MODE) return sample.listing(id);
  const c = sb();
  const l = await must(c.from("hub_listings").select("*").eq("id", id).maybeSingle()); if (!l) return null;
  const p = await must(c.from("hub_profiles").select("*").eq("business_id", l.business_id).maybeSingle());
  return { listing: toListing(l), profile: toProfile(p) };
}

// ---------------------------------------------------------------- your Hub profile
export async function saveProfile(businessId, data) {
  if (SAMPLE_MODE) return sample.saveProfile(businessId, data);
  const c = sb();
  const row = { slug: data.slug, display_name: data.displayName.trim(), headline: data.headline.trim(), about: data.about.trim(), category: data.category, areas: data.areas };
  const exists = await must(c.from("hub_profiles").select("business_id").eq("business_id", businessId).maybeSingle());
  if (exists) {
    if (data.status === "active" || data.status === "hidden") row.status = data.status;
    return toProfile(await must(c.from("hub_profiles").update(row).eq("business_id", businessId).select().single()));
  }
  return toProfile(await must(c.from("hub_profiles").insert({ business_id: businessId, ...row }).select().single()));
}
export async function getContacts(businessId) {
  if (SAMPLE_MODE) return sample.contacts(businessId);
  const r = await must(sb().from("hub_contacts").select("*").eq("business_id", businessId).maybeSingle());
  return { businessId, phone: r?.phone || "", whatsapp: r?.whatsapp || "", email: r?.email || "", website: r?.website || "" };
}
export async function saveContacts(businessId, data) {
  if (SAMPLE_MODE) return sample.saveContacts(businessId, data);
  if (data.website && !/^https?:\/\//i.test(data.website)) throw new Error("Start the website with https://");
  await must(sb().from("hub_contacts").upsert({ business_id: businessId, whatsapp: data.whatsapp.trim() || null, email: data.email.trim() || null, website: data.website.trim() || null, updated_at: new Date().toISOString() }));
}
export async function sendPhoneCode(businessId, phone) {
  if (SAMPLE_MODE) return sample.sendPhoneCode(businessId, phone);
  const { data } = await sb().auth.getSession();
  const res = await fetch("/api/phone/send", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data?.session?.access_token || ""}` }, body: JSON.stringify({ businessId, phone }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "The code couldn't be sent. Try again.");
  return body;
}
export async function confirmPhone(businessId, code) {
  if (SAMPLE_MODE) return sample.confirmPhone(businessId, code);
  return must(sb().rpc("hub_confirm_phone", { business: businessId, code }));
}
export async function uploadLogo(businessId, file) {
  const { blob, dataUrl } = await shrinkImage(file, 400);
  if (SAMPLE_MODE) return dataUrl;
  const path = `hub/${businessId}/logo-${Date.now()}.jpg`;
  await must(sb().storage.from("pictures").upload(path, blob, { contentType: "image/jpeg", upsert: true }));
  await must(sb().from("hub_profiles").update({ logo_path: path }).eq("business_id", businessId));
  return picture(path);
}

// ---------------------------------------------------------------- listings
export async function myListings(businessId) {
  if (SAMPLE_MODE) return sample.myListings(businessId);
  return (await must(sb().from("hub_listings").select("*").eq("business_id", businessId).order("created_at", { ascending: false }))).map(toListing);
}
/** photos: a mix of kept paths/URLs and new File objects. */
export async function saveListing(businessId, data, id) {
  const photos = [];
  for (const p of data.photos || []) {
    if (typeof p === "string") { photos.push(p); continue; }
    const { blob, dataUrl } = await shrinkImage(p, SAMPLE_MODE ? 900 : 1400);
    if (SAMPLE_MODE) { photos.push(dataUrl); continue; }
    const path = `hub/${businessId}/${crypto.randomUUID()}.jpg`;
    await must(sb().storage.from("pictures").upload(path, blob, { contentType: "image/jpeg" }));
    photos.push(path);
  }
  if (SAMPLE_MODE) return sample.saveListing(businessId, { ...data, photos }, id);
  const keep = photos.map((p) => (p.includes("/storage/v1/object/public/pictures/") ? p.split("/storage/v1/object/public/pictures/")[1] : p));
  const row = { kind: data.kind, title: data.title.trim(), category: data.category, areas: data.areas, price_from: data.priceFrom === "" || data.priceFrom === null ? null : Number(data.priceFrom), price_unit: data.priceUnit || null, description: data.description.trim(), photos: keep, link: data.link?.trim() || null };
  if (id) return toListing(await must(sb().from("hub_listings").update(row).eq("id", id).select().single()));
  return toListing(await must(sb().from("hub_listings").insert({ business_id: businessId, ...row }).select().single()));
}
export async function setListingArchived(id, archived) {
  if (SAMPLE_MODE) return sample.setListingArchived(id, archived);
  await must(sb().from("hub_listings").update({ status: archived ? "archived" : "pending" }).eq("id", id));
}
export async function deleteListing(id) {
  if (SAMPLE_MODE) return sample.deleteListing(id);
  await must(sb().from("hub_listings").delete().eq("id", id));
}

// ---------------------------------------------------------------- connect requests
export async function sendRequest(input) {
  if (SAMPLE_MODE) return sample.sendRequest(input);
  return toRequest(await must(sb().rpc("hub_send_request", { sender: input.from, provider: input.to, listing: input.listingId || null, need_text: input.need, budget_text: input.budget || null, needed: input.neededBy || null })));
}
export async function myRequests(businessId) {
  if (SAMPLE_MODE) return sample.requests(businessId);
  const c = sb(); await c.rpc("hub_expire_requests");
  const rows = await must(c.from("hub_requests").select("*, listing:hub_listings(title)").or(`from_business.eq.${businessId},to_business.eq.${businessId}`).order("created_at", { ascending: false }));
  const names = await namesFor(rows.flatMap((r) => [r.from_business, r.to_business]));
  const out = (r) => ({ ...toRequest(r), fromName: names[r.from_business], toName: names[r.to_business], listingTitle: r.listing?.title || null });
  return { sent: rows.filter((r) => r.from_business === businessId).map(out), received: rows.filter((r) => r.to_business === businessId).map(out) };
}
export async function getRequest(id, myBusinessIds) {
  if (SAMPLE_MODE) return sample.request(id);
  const c = sb(); await c.rpc("hub_expire_requests");
  const r = await must(c.from("hub_requests").select("*").eq("id", id).maybeSingle()); if (!r) return null;
  const mySide = myBusinessIds.includes(r.from_business) ? r.from_business : r.to_business;
  const other = mySide === r.from_business ? r.to_business : r.from_business;
  const [profiles, messages, reviews, listing, contact] = await Promise.all([
    must(c.from("hub_profiles").select("*").in("business_id", [r.from_business, r.to_business])),
    must(c.from("hub_messages").select("*").eq("request_id", id).order("created_at")),
    must(c.from("hub_reviews").select("*").eq("request_id", id)),
    r.listing_id ? must(c.from("hub_listings").select("*").eq("id", r.listing_id).maybeSingle()) : null,
    ["accepted", "done"].includes(r.status) ? must(c.rpc("hub_contact", { other })) : [],
  ]);
  const { data: auth } = await c.auth.getUser();
  const myRole = (await must(c.from("business_members").select("role").eq("business_id", mySide).eq("user_id", auth.user.id).maybeSingle()))?.role;
  const find = (b) => toProfile(profiles.find((p) => p.business_id === b));
  return {
    request: toRequest(r), mySide, other, iAsked: mySide === r.from_business, canManage: ["owner", "admin"].includes(myRole),
    from: find(r.from_business), to: find(r.to_business), listing: toListing(listing),
    messages: messages.map((m) => ({ id: m.id, requestId: m.request_id, fromBusiness: m.from_business, body: m.body, createdAt: m.created_at, mine: m.from_business === mySide, authorName: "" })),
    reviews: reviews.map(toReview), contact: contact?.[0] ? { phone: contact[0].phone, whatsapp: contact[0].whatsapp, email: contact[0].email, website: contact[0].website } : null,
  };
}
export async function answerRequest(id, accept, reason) {
  if (SAMPLE_MODE) return sample.answerRequest(id, accept, reason);
  await must(sb().rpc("hub_answer_request", { request: id, accept, reason: reason || null }));
}
export async function closeRequest(id, done) {
  if (SAMPLE_MODE) return sample.closeRequest(id, done);
  await must(sb().rpc("hub_close_request", { request: id, done }));
}
export async function sendMessage(id, body) {
  if (SAMPLE_MODE) return sample.sendMessage(id, body);
  await must(sb().rpc("hub_send_message", { request: id, body_text: body }));
}
export async function leaveReview(id, rating, body) {
  if (SAMPLE_MODE) return sample.leaveReview(id, rating, body);
  await must(sb().rpc("hub_leave_review", { request: id, stars: rating, body_text: body }));
}
export async function replyReview(id, text) {
  if (SAMPLE_MODE) return sample.replyReview(id, text);
  await must(sb().rpc("hub_reply_review", { review: id, reply_text: text }));
}
export async function report(kind, targetId, reason, details) {
  if (SAMPLE_MODE) return sample.report(kind, targetId, reason, details);
  await must(sb().rpc("hub_report", { kind, target: targetId, why: reason, more: details || null }));
}

// ---------------------------------------------------------------- verification and saved
export async function getVerification(businessId) {
  if (SAMPLE_MODE) return sample.verification(businessId);
  const v = await must(sb().from("hub_verifications").select("*").eq("business_id", businessId).order("created_at", { ascending: false }).limit(1).maybeSingle());
  return v && { id: v.id, businessId: v.business_id, cacNumber: v.cac_number, status: v.status, note: v.note, createdAt: v.created_at };
}
export async function requestVerification(businessId, cac) {
  if (SAMPLE_MODE) return sample.requestVerification(businessId, cac);
  return must(sb().rpc("hub_request_verification", { business: businessId, cac: cac?.trim() || null }));
}
export async function savedIds() {
  if (SAMPLE_MODE) return sample.saved();
  const c = getClient(); if (!c) return [];
  const { data: auth } = await c.auth.getUser(); if (!auth?.user) return [];
  return (await must(c.from("hub_saved").select("business_id"))).map((r) => r.business_id);
}
export async function toggleSaved(businessId) {
  if (SAMPLE_MODE) return sample.toggleSaved(businessId);
  const c = sb(); const { data: auth } = await c.auth.getUser(); if (!auth?.user) throw new Error("Sign in to save providers.");
  const has = await must(c.from("hub_saved").select("business_id").eq("business_id", businessId).maybeSingle());
  if (has) { await must(c.from("hub_saved").delete().eq("business_id", businessId).eq("user_id", auth.user.id)); return false; }
  await must(c.from("hub_saved").insert({ user_id: auth.user.id, business_id: businessId })); return true;
}

// ---------------------------------------------------------------- PlugNet staff
export async function staffQueue() {
  if (SAMPLE_MODE) return sample.staffQueue();
  const c = sb();
  const [listings, verifications, reports, phones, settings] = await Promise.all([
    must(c.from("hub_listings").select("*").in("status", ["pending", "hidden"]).order("created_at")),
    must(c.from("hub_verifications").select("*").eq("status", "pending").order("created_at")),
    must(c.from("hub_reports").select("*").eq("status", "open").order("created_at")),
    must(c.from("hub_profiles").select("business_id, display_name, slug").is("phone_checked_at", null)),
    getSettings(),
  ]);
  const names = await namesFor([...listings.map((l) => l.business_id), ...verifications.map((v) => v.business_id)]);
  const count = (r) => reports.filter((x) => x.target_id === r.target_id).length;
  return {
    listings: listings.map((l) => ({ ...toListing(l), businessName: names[l.business_id] })),
    verifications: verifications.map((v) => ({ id: v.id, businessId: v.business_id, cacNumber: v.cac_number, createdAt: v.created_at, businessName: names[v.business_id] })),
    reports: reports.map((r) => ({ id: r.id, targetKind: r.target_kind, targetId: r.target_id, reason: r.reason, details: r.details, createdAt: r.created_at, targetName: `${r.target_kind} ${r.target_id.slice(0, 8)}`, count: count(r) })),
    phones: phones.map((p) => ({ businessId: p.business_id, displayName: p.display_name, slug: p.slug })),
    settings,
  };
}
export async function staffReviewListing(id, approve, note) { if (SAMPLE_MODE) return sample.staffReviewListing(id, approve, note); await must(sb().rpc("hub_staff_review_listing", { listing: id, approve, note: note || null })); }
export async function staffDecideVerification(id, approve, note) { if (SAMPLE_MODE) return sample.staffDecideVerification(id, approve, note); await must(sb().rpc("hub_staff_decide_verification", { verification: id, approve, note: note || null })); }
export async function staffMarkPhone(businessId, phone) { if (SAMPLE_MODE) return sample.staffMarkPhone(businessId, phone); await must(sb().rpc("hub_staff_mark_phone", { business: businessId, phone_number: phone })); }
export async function staffCloseReport(id, action) { if (SAMPLE_MODE) return sample.staffCloseReport(id, action); await must(sb().rpc("hub_staff_close_report", { report: id, action })); }
export async function staffSaveSettings(s) {
  if (SAMPLE_MODE) return sample.staffSaveSettings(s);
  await must(sb().from("hub_settings").update({ review_listings: Boolean(s.reviewListings), max_open_requests: Number(s.maxOpenRequests), answer_days: Number(s.answerDays), updated_at: new Date().toISOString() }).eq("id", true));
}
