"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { useMeArea } from "@/components/MeShell";
import { Badges, Status, timeAgo } from "@/components/bits";
import { getVerification, myListings, myRequests } from "@/lib/hub";

export default function Overview() {
  const me = useMeArea();
  const b = me.business; const p = b.hub;
  const [info, setInfo] = useState(null);
  useEffect(() => {
    if (!p) { setInfo({}); return; }
    Promise.all([myListings(b.id), myRequests(b.id), getVerification(b.id)]).then(([listings, req, ver]) => setInfo({ listings, req, ver })).catch(() => setInfo({}));
  }, [b.id, p]); // eslint-disable-line react-hooks/exhaustive-deps
  const manager = ["owner", "admin"].includes(b.role);
  if (!info) return <p role="status">Loading…</p>;

  if (!p) return <div className="grid">
    <section className="card glass"><h2>Put {b.name} on the Hub</h2><p className="sub">Create a free Hub profile so businesses can find you, and so you can send connect requests yourself. It takes about three minutes.</p>
      {manager ? <Link className="btn primary" href="/me/profile">Create the Hub profile</Link> : <p className="notice info">Only the owner or an admin of {b.name} can create its Hub profile. Ask them, or switch business above.</p>}
    </section>
  </div>;

  const live = info.listings.filter((l) => l.status === "live").length;
  const pending = info.listings.filter((l) => l.status === "pending").length;
  const waiting = info.req.received.filter((r) => r.status === "open");
  const steps = [
    { done: true, title: "Hub profile", text: "Your business is on the Hub.", href: "/me/profile", cta: "Edit profile" },
    { done: Boolean(p.phoneCheckedAt), title: "Check your phone", text: p.phoneCheckedAt ? "Done. You can send and accept requests." : "Needed before you can send or accept connect requests.", href: "/me/profile#phone", cta: "Check now" },
    { done: live + pending > 0, title: "Add a listing", text: live + pending > 0 ? `${live} live, ${pending} waiting for PlugNet.` : "List a service so businesses can find you.", href: "/me/listings/new", cta: "Add listing" },
    { done: Boolean(p.verifiedAt), title: "Get Verified", text: p.verifiedAt ? "Verified. You appear first in search." : info.ver?.status === "pending" ? "Your CAC number is with PlugNet." : "Shown first in search, with a Verified badge.", href: "/me/profile#verify", cta: info.ver?.status === "pending" ? "See request" : "Get Verified" },
  ];
  return <div className="grid">
    <section className="card glass" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
      <div><h2 style={{ margin: 0 }}>{p.displayName}</h2><p className="sub" style={{ margin: "6px 0 0" }}><span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}><Badges profile={p} />{p.status !== "active" && <Status value="hidden" />}</span></p></div>
      <Link className="btn small" href={`/p/${p.slug}`}><Icon name="external" size={14} />See your public profile</Link>
    </section>
    <div className="steps">{steps.map((s) => <div key={s.title} className={`step glass ${s.done ? "done" : ""}`}><b>{s.done ? "✓ " : ""}{s.title}</b><p>{s.text}</p>{(!s.done || s.title === "Hub profile") && <Link className="btn small" href={s.href}>{s.cta}</Link>}</div>)}</div>
    <div className="stat-row">
      <div className="stat glass"><b>{waiting.length}</b><span>Requests waiting for your answer</span></div>
      <div className="stat glass"><b>{info.req.sent.filter((r) => r.status === "open").length}</b><span>Your requests waiting (max 5)</span></div>
      <div className="stat glass"><b>{live}</b><span>Live listings</span></div>
      <div className="stat glass"><b>{p.ratingCount ? p.ratingAvg : "–"}</b><span>{p.ratingCount ? `Rating from ${p.ratingCount} review${p.ratingCount === 1 ? "" : "s"}` : "No reviews yet"}</span></div>
    </div>
    {waiting.length > 0 && <section className="card glass"><h2>Answer these first</h2><p className="sub">Requests close if you don't answer within 3 days.</p>
      <div className="req-list">{waiting.map((r) => <Link key={r.id} href={`/me/requests/${r.id}`} className="req glass"><div className="req-main"><b>{r.fromName}</b><p>{r.need}</p></div><div className="req-side"><Status value={r.status} /><span>{timeAgo(r.createdAt)}</span></div></Link>)}</div>
    </section>}
  </div>;
}
