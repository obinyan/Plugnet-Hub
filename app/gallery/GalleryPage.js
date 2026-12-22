"use client";
// Gallery (redesign): featured providers, then the work itself, drifting past. Tap any picture to open it.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { ListingArt, Logo } from "@/components/bits";
import { CATEGORIES, areasText, categoryShort } from "@/lib/catalog";
import { allListings, allProfiles } from "@/lib/hub";

const rank = (p) => (p.verifiedAt ? 1000 : 0) + (p.ratingAvg || 0) * 20 + (p.jobsDone || 0);

export default function GalleryPage() {
  const [data, setData] = useState({ profiles: [], listings: [], ready: false });
  const [cat, setCat] = useState("");
  const [pick, setPick] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => { Promise.all([allProfiles(), allListings()]).then(([profiles, listings]) => setData({ profiles, listings, ready: true })).catch(() => setData((d) => ({ ...d, ready: true }))); }, []);

  const byId = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.businessId, p])), [data.profiles]);
  const work = data.listings.filter((l) => byId[l.businessId] && (!cat || l.category === cat));
  const used = CATEGORIES.filter((c) => data.listings.some((l) => l.category === c.id));
  const featured = data.profiles.filter((p) => !p.isPlugnet && (!cat || p.category === cat || work.some((l) => l.businessId === p.businessId))).sort((a, b) => rank(b) - rank(a)).slice(0, 7);
  const at = (i) => featured.length ? featured[((i % featured.length) + featured.length) % featured.length] : null;
  const rows = [0, 1, 2].map((r) => work.filter((_, i) => i % 3 === r)).filter((r) => r.length);
  const tile = (l, key, hidden) => { const p = byId[l.businessId]; return <Link key={key} href={`/l/${l.id}`} className="tile" tabIndex={hidden ? -1 : 0} aria-hidden={hidden || undefined}>
    <ListingArt listing={l} /><span><b>{l.title}</b>{p?.displayName} · {categoryShort(l.category)}</span></Link>; };

  return <>
    <div className="page-head"><div><h1>Gallery</h1><p>Real work from Hub businesses. Tap a picture to meet the person behind it.</p></div>
      <button type="button" className="btn small" aria-pressed={still} onClick={() => setStill(!still)}><Icon name={still ? "grid" : "dots"} size={15} />{still ? "Moving rows" : "Show as a grid"}</button></div>
    <div className="chips" role="group" aria-label="Category" style={{ marginBottom: 22 }}>
      <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat("")}>Everyone</button>
      {used.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setPick(0); }}>{c.short}</button>)}
    </div>

    {featured.length > 0 && <div className="feature-row" aria-label="Featured providers">
      <button type="button" aria-label="Previous provider" onClick={() => setPick(pick - 1)}><Icon name="left" size={18} /></button>
      {(featured.length > 2 ? [-1, 0, 1] : [0]).map((d) => { const p = at(pick + d); return <Link key={`${d}-${p.businessId}`} href={`/p/${p.slug}`} className={`fcard ${d === 0 ? "on" : ""}`} tabIndex={d === 0 ? 0 : -1} aria-hidden={d !== 0 || undefined}>
        <Logo profile={p} size={d === 0 ? "lg" : ""} /><b>{p.displayName}</b><small>{categoryShort(p.category)} · {areasText(p.areas)}</small>
        <div className="chips">{p.ratingCount > 0 && <span className="mini">★ {Number(p.ratingAvg).toFixed(1)}</span>}{p.jobsDone > 0 && <span className="mini">{p.jobsDone} jobs</span>}{p.verifiedAt && <span className="mini ok">Verified</span>}</div>
      </Link>; })}
      <button type="button" aria-label="Next provider" onClick={() => setPick(pick + 1)}><Icon name="right" size={18} /></button>
    </div>}

    {!data.ready ? <p role="status">Loading…</p> : work.length === 0 ? <div className="empty-state"><b>No pictures here yet.</b>{data.listings.length === 0 ? "Work that businesses add to the Hub shows up here." : "Pick another category."}</div>
      : still || work.length < 6 ? <div className="gallery-grid">{work.map((l) => tile(l, l.id))}</div>
      : <div className="drift">{rows.map((r, i) => <div key={i} className={`drift-row ${i % 2 ? "rev" : ""}`}>{[...r, ...r].map((l, j) => tile(l, `${l.id}-${j}`, j >= r.length))}</div>)}</div>}
  </>;
}
