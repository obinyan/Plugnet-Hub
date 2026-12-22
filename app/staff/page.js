"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { ListingArt, Status, timeAgo } from "@/components/bits";
import { Notice, useUi } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { KINDS, REPORT_REASONS, areasText, categoryName, priceText } from "@/lib/catalog";
import { staffCloseReport, staffDecideVerification, staffMarkPhone, staffQueue, staffReviewListing, staffSaveSettings } from "@/lib/hub";

const TABS = [["listings", "Listings"], ["verifications", "Verification"], ["phones", "Phone checks"], ["reports", "Reports"], ["settings", "Settings"]];

export default function Staff() {
  const me = useMe();
  const router = useRouter();
  const { toast } = useUi();
  const [q, setQ] = useState(null);
  const [tab, setTab] = useState("listings");
  const [notes, setNotes] = useState({});
  const [error, setError] = useState("");
  const load = () => staffQueue().then(setQ).catch((e) => setError(e.message));
  useEffect(() => { if (!me.loading && !me.user) router.replace("/login?next=/staff"); if (me.user?.staff) load(); }, [me.loading, me.user]); // eslint-disable-line react-hooks/exhaustive-deps
  if (me.loading) return <p role="status">Loading…</p>;
  if (!me.user?.staff) return <div className="empty-state"><b>PlugNet staff only.</b>This page is for the people who check listings and reports.</div>;
  if (!q) return error ? <Notice kind="error">{error}</Notice> : <p role="status">Loading…</p>;
  const act = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { toast(e.message); } };
  const note = (id) => notes[id] || "";
  const counts = { listings: q.listings.length, verifications: q.verifications.length, phones: q.phones.length, reports: q.reports.length };

  return <div className="grid">
    <div className="me-head"><div><h1>PlugNet staff</h1><p>Check what's waiting, oldest first.</p></div></div>
    <nav className="subnav" aria-label="Staff">{TABS.map(([k, label]) => <a key={k} href={`#${k}`} aria-current={tab === k ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab(k); }}>{label}{counts[k] > 0 && <span className="count">{counts[k]}</span>}</a>)}</nav>

    {tab === "listings" && (q.listings.length === 0 ? <div className="empty-state"><b>No listings waiting.</b></div> : <div className="queue">{q.listings.map((l) => <article key={l.id} className="queue-item glass">
      <header><span style={{ display: "flex", gap: 10, alignItems: "center" }}><ListingArt listing={l} className="logo" /><b>{l.title}</b></span><Status value={l.status} /></header>
      <p><b>{l.businessName}</b> · {KINDS[l.kind]} · {categoryName(l.category)} · {l.kind === "portfolio" ? "" : priceText(l)} · {areasText(l.areas)} · sent {timeAgo(l.createdAt)}</p>
      <p className="prose" style={{ fontSize: 14 }}>{l.description || "(no description)"}</p>
      {l.link && <p>Link: <a href={l.link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--link)" }}>{l.link}</a></p>}
      {l.photos?.length > 0 && <div className="photo-edit">{l.photos.map((src) => <figure key={src}><img src={src} alt="" /></figure>)}</div>}
      <label className="field" style={{ margin: 0 }}><span>Note to the business (needed when asking for changes)</span><input value={note(l.id)} onChange={(e) => setNotes({ ...notes, [l.id]: e.target.value })} maxLength={500} placeholder="e.g. Remove the phone number from the description" /></label>
      <div className="card-actions"><button type="button" className="btn small primary" onClick={() => act(() => staffReviewListing(l.id, true, note(l.id)), "Approved: it's live")}><Icon name="check" size={14} />Approve</button><button type="button" className="btn small danger" disabled={!note(l.id).trim()} onClick={() => act(() => staffReviewListing(l.id, false, note(l.id)), "Sent back for changes")}>Ask for changes</button><Link className="btn small" href={`/l/${l.id}`}>Open</Link></div>
    </article>)}</div>)}

    {tab === "verifications" && (q.verifications.length === 0 ? <div className="empty-state"><b>No verification requests.</b></div> : <div className="queue">{q.verifications.map((v) => <article key={v.id} className="queue-item glass">
      <header><b>{v.businessName}</b><span className="badge warn">CAC {v.cacNumber}</span></header>
      <p>Look the number up on the CAC public search (search.cac.gov.ng) and check the name matches the business. Sent {timeAgo(v.createdAt)}.</p>
      <label className="field" style={{ margin: 0 }}><span>Note (shown to them if refused)</span><input value={note(v.id)} onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })} maxLength={500} placeholder="e.g. The name on CAC is different" /></label>
      <div className="card-actions"><button type="button" className="btn small primary" onClick={() => act(() => staffDecideVerification(v.id, true, note(v.id)), "Verified")}>Approve</button><button type="button" className="btn small danger" onClick={() => act(() => staffDecideVerification(v.id, false, note(v.id)), "Refused")}>Refuse</button></div>
    </article>)}</div>)}

    {tab === "phones" && (q.phones.length === 0 ? <div className="empty-state"><b>Every profile's phone is checked.</b></div> : <div className="queue">
      <p className="sub">Until texted codes are switched on, call the business, confirm who they are, and enter the number you called.</p>
      {q.phones.map((p) => <PhoneRow key={p.businessId} p={p} onDone={(phone) => act(() => staffMarkPhone(p.businessId, phone), "Phone marked as checked")} />)}
    </div>)}

    {tab === "reports" && (q.reports.length === 0 ? <div className="empty-state"><b>No open reports.</b></div> : <div className="queue">{q.reports.map((r) => <article key={r.id} className="queue-item glass">
      <header><b>{r.targetKind}: {r.targetName}</b><span className="badge bad">{r.count} report{r.count === 1 ? "" : "s"}</span></header>
      <p>{REPORT_REASONS.find((x) => x.id === r.reason)?.name}{r.details ? `: “${r.details}”` : ""} · {timeAgo(r.createdAt)}</p>
      <div className="card-actions">
        {r.targetKind === "listing" && <Link className="btn small" href={`/l/${r.targetId}`}>Open listing</Link>}
        <button type="button" className="btn small danger" onClick={() => act(() => staffCloseReport(r.id, "remove"), "Removed")}>{r.targetKind === "profile" ? "Remove the business" : r.targetKind === "listing" ? "Hide the listing" : "Remove it"}</button>
        <button type="button" className="btn small" onClick={() => act(() => staffCloseReport(r.id, "dismiss"), "Dismissed")}>Dismiss (it's fine)</button>
      </div>
    </article>)}</div>)}

    {tab === "settings" && <SettingsForm s={q.settings} onSave={(s) => act(() => staffSaveSettings(s), "Settings saved")} />}
  </div>;
}

function PhoneRow({ p, onDone }) {
  const [phone, setPhone] = useState("");
  return <article className="queue-item glass"><header><b>{p.displayName}</b><Link className="link-btn" href={`/p/${p.slug}`}>Profile</Link></header>
    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); onDone(phone); }}><label className="field"><span>Number you called</span><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234" required /></label><button className="btn small primary" type="submit">Mark checked</button></form>
  </article>;
}

function SettingsForm({ s, onSave }) {
  const [f, setF] = useState(s);
  return <form className="card glass" style={{ maxWidth: 560 }} onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
    <h2>Hub settings</h2>
    <label className="check"><input type="checkbox" checked={f.reviewListings} onChange={(e) => setF({ ...f, reviewListings: e.target.checked })} /> Check new and changed listings before they go live (planned for the first 3 months)</label>
    <div className="field-row">
      <label className="field"><span>Open requests per business</span><input type="number" min="1" max="20" value={f.maxOpenRequests} onChange={(e) => setF({ ...f, maxOpenRequests: e.target.value })} /></label>
      <label className="field"><span>Days to answer a request</span><input type="number" min="1" max="14" value={f.answerDays} onChange={(e) => setF({ ...f, answerDays: e.target.value })} /></label>
    </div>
    <button className="btn primary" type="submit">Save settings</button>
  </form>;
}
