"use client";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui";
import { CATEGORIES, KINDS, REPORT_REASONS, areasText, categoryShort, priceText } from "@/lib/catalog";
import { report } from "@/lib/hub";

const ART = { delivery: ["#2b6cf0", "#14b8a6"], payments: ["#4f46e5", "#22c55e"], photography: ["#9333ea", "#f97316"], "web-design": ["#5b47ff", "#22b8cf"], marketing: ["#db2777", "#f59e0b"], accounting: ["#0f766e", "#2563eb"], printing: ["#c2410c", "#eab308"], installation: ["#1d4ed8", "#0891b2"], training: ["#7c3aed", "#db2777"], "themes-plugins": ["#6d28d9", "#2563eb"], software: ["#3730a3", "#0ea5e9"], other: ["#475569", "#6366f1"] };
export function initials(name = "") { const p = String(name).trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || "") + (p[1]?.[0] || "")).toUpperCase() || "P"; }

export function Logo({ profile, size = "" }) {
  return <span className={`logo ${size}`} aria-hidden="true">{profile?.logoUrl ? <img src={profile.logoUrl} alt="" /> : profile?.isPlugnet ? <img src="/plugnet-mark.svg" alt="" style={{ objectFit: "contain", padding: "18%", background: "#05061F" }} /> : initials(profile?.displayName)}</span>;
}

/** A listing's picture, or a coloured panel with its category icon when there's no photo. */
export function ListingArt({ listing, className = "", src }) {
  const [a1, a2] = ART[listing.category] || ART.other;
  const photo = src || listing.photos?.[0];
  const icon = CATEGORIES.find((c) => c.id === listing.category)?.icon || "dots";
  return <div className={`art ${className}`} style={{ "--a1": a1, "--a2": a2 }}>{photo ? <img src={photo} alt="" /> : <Icon name={icon} size={44} />}</div>;
}

export function Badges({ profile, small }) {
  return <>
    {profile.isPlugnet && <span className="badge plugnet"><Icon name="plug" size={12} />PlugNet</span>}
    {profile.verifiedAt && <span className="badge verified" title={profile.verifiedVia === "customer" ? "A PlugNet product customer for 3 months or more" : "CAC registration checked by PlugNet"}><Icon name="badge" size={12} />Verified</span>}
    {!small && profile.phoneCheckedAt && <span className="badge phone"><Icon name="phone" size={12} />Phone checked</span>}
  </>;
}

export function Stars({ avg, count, empty = "New on the Hub" }) {
  if (!count) return <span className="stars"><small>{empty}</small></span>;
  return <span className="stars" aria-label={`${avg} out of 5 from ${count} review${count === 1 ? "" : "s"}`}><Icon name="star" size={14} />{Number(avg).toFixed(1)} <small>({count})</small></span>;
}

export function ProviderCard({ p }) {
  return <Link href={`/p/${p.slug}`} className="pcard glass">
    <header><Logo profile={p} /><div><h3>{p.displayName}</h3><small>{categoryShort(p.category)} · {areasText(p.areas)}</small></div></header>
    {p.headline && <p>{p.headline}</p>}
    <footer><Badges profile={p} small /><Stars avg={p.ratingAvg} count={p.ratingCount} />{p.jobsDone > 0 && <span>· {p.jobsDone} job{p.jobsDone === 1 ? "" : "s"} done</span>}</footer>
  </Link>;
}

export function ListingCard({ l, profile, showStatus }) {
  return <Link href={`/l/${l.id}`} className="lcard glass">
    <ListingArt listing={l} />
    <div className="lcard-body">
      <span className="lcard-kind">{KINDS[l.kind]} · {categoryShort(l.category)}</span>
      <h3>{l.title}</h3>
      {profile && <span className="by"><Logo profile={profile} size="sm" />{profile.displayName}{profile.verifiedAt && <Icon name="badge" size={14} />}</span>}
      {showStatus && <span className="status-row"><Status value={l.status} /></span>}
      <span className="price">{l.kind === "portfolio" ? areasText(l.areas) : priceText(l)}</span>
    </div>
  </Link>;
}

const STATUS_WORDS = { open: "Waiting for answer", accepted: "Accepted", declined: "Declined", expired: "Closed (no answer)", cancelled: "Cancelled", done: "Done", pending: "Waiting for PlugNet", live: "Live", rejected: "Needs changes", hidden: "Hidden", archived: "Archived" };
export function Status({ value }) { return <span className={`status ${value}`}>{STATUS_WORDS[value] || value}</span>; }

export function timeAgo(value) {
  if (!value) return "";
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} day${Math.floor(s / 86400) === 1 ? "" : "s"} ago`;
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
export function timeLeft(value) {
  const s = (new Date(value).getTime() - Date.now()) / 1000;
  if (s <= 0) return "closed";
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min left`;
  if (s < 86400) return `${Math.floor(s / 3600)} h left`;
  return `${Math.floor(s / 86400)} day${Math.floor(s / 86400) === 1 ? "" : "s"} left`;
}

/** "Report" link that opens a small dialog. Signed-out people are sent to sign in. */
export function ReportButton({ kind, id, signedIn, label = "Report" }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("scam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useUi();
  if (!signedIn) return <Link className="link-btn" href={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)}`}><Icon name="flag" size={13} /> {label}</Link>;
  const send = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await report(kind, id, reason, details); setOpen(false); toast("Thanks. PlugNet will look at it."); } catch (err) { toast(err.message); } finally { setBusy(false); }
  };
  return <>
    <button type="button" className="link-btn" onClick={() => setOpen(true)}><Icon name="flag" size={13} /> {label}</button>
    {open && createPortal(<div className="dialog-back" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <form className="dialog glass" role="dialog" aria-modal="true" aria-labelledby="report-title" onSubmit={send}>
        <h2 id="report-title">Report this {kind}</h2>
        <p>PlugNet reads every report. Three reports in a week hide a listing until we've looked.</p>
        <label className="field"><span>What's wrong?</span><select value={reason} onChange={(e) => setReason(e.target.value)}>{REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label className="field"><span>Anything else we should know? (optional)</span><textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} /></label>
        <div className="card-actions"><button type="button" className="btn small" onClick={() => setOpen(false)}>Cancel</button><button type="submit" className="btn small primary" disabled={busy}>Send report</button></div>
      </form>
    </div>, document.body)}
  </>;
}
