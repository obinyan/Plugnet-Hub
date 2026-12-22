"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMeArea } from "@/components/MeShell";
import { Status, timeAgo, timeLeft } from "@/components/bits";
import { myRequests } from "@/lib/hub";

export default function Requests() {
  const me = useMeArea(); const b = me.business;
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("received");
  useEffect(() => { if (b.hub) myRequests(b.id).then(setData).catch(() => setData({ sent: [], received: [] })); }, [b.id, b.hub]);
  if (!b.hub) return <div className="empty-state"><b>Create your Hub profile first.</b><Link className="btn primary" href="/me/profile">Create profile</Link></div>;
  if (!data) return <p role="status">Loading…</p>;
  const list = data[tab];
  const waiting = data.received.filter((r) => r.status === "open").length;
  return <div className="grid">
    <div className="page-head"><div><h1>Requests and messages</h1><p>{data.sent.filter((r) => r.status === "open").length} of 5 open requests sent · businesses have 3 days to answer</p></div><Link className="btn small primary" href="/search">Find a provider</Link></div>
    <div className="seg" role="tablist" aria-label="Requests" style={{ alignSelf: "flex-start" }}>
      <button type="button" role="tab" aria-selected={tab === "received"} aria-pressed={tab === "received"} onClick={() => setTab("received")}>Received{waiting ? ` (${waiting} waiting)` : ""}</button>
      <button type="button" role="tab" aria-selected={tab === "sent"} aria-pressed={tab === "sent"} onClick={() => setTab("sent")}>Sent ({data.sent.filter((r) => r.status === "open").length} of 5 open)</button>
    </div>
    {list.length === 0 ? <div className="empty-state">{tab === "received" ? <><b>No requests yet.</b>Businesses that find you on the Hub will send requests here. Live listings and a Verified badge help.</> : <><b>You haven't sent any requests.</b><Link className="btn primary" href="/search">Find a provider</Link></>}</div> :
      <div className="req-list" role="tabpanel">{list.map((r) => <Link key={r.id} href={`/me/requests/${r.id}`} className="req glass">
        <div className="req-main"><b>{tab === "received" ? r.fromName : r.toName}</b><p>{r.listingTitle ? `${r.listingTitle} · ` : ""}{r.need}</p></div>
        <div className="req-side"><Status value={r.status} /><span>{r.status === "open" ? timeLeft(r.expiresAt) : timeAgo(r.createdAt)}</span></div>
      </Link>)}</div>}
  </div>;
}
