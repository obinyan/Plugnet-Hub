"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { ListingCard, ProviderCard } from "@/components/bits";
import { AREAS, CATEGORIES, KINDS, areaName, categoryName } from "@/lib/catalog";
import { allListings, allProfiles } from "@/lib/hub";

const words = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const covers = (areas, area) => !area || areas.includes(area) || areas.includes("lagos-all") && !["nationwide", "online"].includes(area) || areas.includes("nationwide") || (area === "online" && areas.includes("online"));

export default function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [data, setData] = useState({ profiles: [], listings: [], ready: false });
  const [showFilters, setShowFilters] = useState(false);
  const f = { q: params.get("q") || "", category: params.get("category") || "", area: params.get("area") || "", verified: params.get("verified") === "1", max: params.get("max") || "", kind: params.get("kind") || "", view: params.get("view") === "providers" ? "providers" : "services" };
  const [q, setQ] = useState(f.q);
  useEffect(() => setQ(f.q), [f.q]);
  useEffect(() => { Promise.all([allProfiles(), allListings()]).then(([profiles, listings]) => setData({ profiles, listings, ready: true })).catch(() => setData((d) => ({ ...d, ready: true }))); }, []);
  const set = (changes) => {
    const p = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([k, v]) => { if (v === "" || v === false || v === null || v === undefined) p.delete(k); else p.set(k, v === true ? "1" : v); });
    router.replace(`${path}?${p}`, { scroll: false });
  };

  const byId = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.businessId, p])), [data.profiles]);
  const terms = words(f.q).split(/\s+/).filter(Boolean);
  const match = (text) => terms.every((t) => words(text).includes(t));
  const rank = (p) => (p?.verifiedAt ? 1000 : 0) + (p?.ratingAvg || 0) * 20 + (p?.jobsDone || 0) + (p?.phoneCheckedAt ? 5 : 0);

  const listings = useMemo(() => data.listings.filter((l) => {
    const p = byId[l.businessId]; if (!p) return false;
    if (f.category && l.category !== f.category) return false;
    if (f.kind && l.kind !== f.kind) return false;
    if (f.verified && !p.verifiedAt) return false;
    if (f.max && l.priceFrom !== null && l.priceFrom > Number(f.max)) return false;
    if (!covers(l.areas, f.area)) return false;
    return !terms.length || match(`${l.title} ${l.description} ${categoryName(l.category)} ${p.displayName}`);
  }).sort((a, b) => rank(byId[b.businessId]) - rank(byId[a.businessId])), [data, f.category, f.kind, f.verified, f.max, f.area, f.q]); // eslint-disable-line react-hooks/exhaustive-deps

  const providers = useMemo(() => data.profiles.filter((p) => {
    if (f.category && p.category !== f.category && !data.listings.some((l) => l.businessId === p.businessId && l.category === f.category)) return false;
    if (f.verified && !p.verifiedAt) return false;
    if (!covers(p.areas, f.area)) return false;
    return !terms.length || match(`${p.displayName} ${p.headline} ${p.about} ${categoryName(p.category)} ${data.listings.filter((l) => l.businessId === p.businessId).map((l) => l.title).join(" ")}`);
  }).sort((a, b) => rank(b) - rank(a)), [data, f.category, f.verified, f.area, f.q]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = f.view === "providers" ? providers : listings;
  const active = [f.category && categoryName(f.category), f.area && areaName(f.area), f.verified && "Verified only", f.max && `Up to ₦${Number(f.max).toLocaleString("en-NG")}`, f.kind && KINDS[f.kind]].filter(Boolean);

  return <>
    <div className="me-head"><div><h1>{f.category ? categoryName(f.category) : f.q ? `Results for “${f.q}”` : "Find services"}</h1><p>{data.ready ? `${list.length} ${f.view === "providers" ? (list.length === 1 ? "provider" : "providers") : (list.length === 1 ? "service" : "services")}${active.length ? ` · ${active.join(" · ")}` : ""}` : "Loading…"}</p></div></div>
    <div className="search-layout">
      <form className={`filters glass ${showFilters ? "open" : ""}`} onSubmit={(e) => { e.preventDefault(); set({ q: q.trim() }); setShowFilters(false); }} aria-label="Filters">
        <h2>Filters</h2>
        <label className="field"><span>Search</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => q !== f.q && set({ q: q.trim() })} placeholder="e.g. rider, Paystack, labels" /></label>
        <label className="field"><span>Service</span><select value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">All services</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Area</span><select value={f.area} onChange={(e) => set({ area: e.target.value })}><option value="">Anywhere</option>{AREAS.filter((a) => a.id !== "lagos-all").map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        {f.view === "services" && <>
          <label className="field"><span>Price up to (₦)</span><select value={f.max} onChange={(e) => set({ max: e.target.value })}><option value="">Any price</option>{[5000, 20000, 50000, 100000, 250000, 1000000].map((n) => <option key={n} value={n}>₦{n.toLocaleString("en-NG")}</option>)}</select></label>
          <label className="field"><span>Type</span><select value={f.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">Services and products</option><option value="service">Services</option><option value="digital">Digital products</option></select></label>
        </>}
        <label className="check"><input type="checkbox" checked={f.verified} onChange={(e) => set({ verified: e.target.checked })} /> Verified businesses only</label>
        <button type="submit" className="btn primary small">Apply</button>
        {active.length > 0 && <button type="button" className="btn small" onClick={() => { setQ(""); router.replace(`${path}${f.view === "providers" ? "?view=providers" : ""}`); }}>Clear filters</button>}
      </form>
      <div>
        <div className="result-head">
          <div className="seg" role="group" aria-label="Show">
            <button type="button" aria-pressed={f.view === "services"} onClick={() => set({ view: "" })}>Services</button>
            <button type="button" aria-pressed={f.view === "providers"} onClick={() => set({ view: "providers", max: "", kind: "" })}>Providers</button>
          </div>
          <button type="button" className="btn small filter-toggle" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><Icon name="filter" size={15} />Filters{active.length ? ` (${active.length})` : ""}</button>
        </div>
        {!data.ready ? <p role="status">Loading…</p> : list.length === 0 ? <div className="empty-state"><b>Nothing matches yet.</b>Try fewer words, another area, or switch to {f.view === "providers" ? "services" : "providers"}. The Hub is new and growing every week.</div>
          : f.view === "providers" ? <div className="card-grid">{providers.map((p) => <ProviderCard key={p.businessId} p={p} />)}</div>
          : <div className="card-grid">{listings.map((l) => <ListingCard key={l.id} l={l} profile={byId[l.businessId]} />)}</div>}
      </div>
    </div>
  </>;
}
