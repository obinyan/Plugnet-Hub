"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProviderCard } from "@/components/bits";
import { allProfiles, savedIds } from "@/lib/hub";
export default function Saved() {
  const [list, setList] = useState(null);
  useEffect(() => { Promise.all([savedIds(), allProfiles()]).then(([ids, ps]) => setList(ps.filter((p) => ids.includes(p.businessId)))).catch(() => setList([])); }, []);
  if (!list) return <p role="status">Loading…</p>;
  return list.length === 0 ? <div className="empty-state"><b>Nothing saved yet.</b>Tap “Save” on a provider's profile to keep them here.<br /><Link className="btn" href="/search?view=providers">Browse providers</Link></div>
    : <div className="card-grid">{list.map((p) => <ProviderCard key={p.businessId} p={p} />)}</div>;
}
