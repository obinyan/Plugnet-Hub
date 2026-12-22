"use client";
// Discover (redesign): a feed of what Hub businesses offer, with Plug AI, suggestions and categories on the side.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import PlugAIMark from "@/components/PlugAIMark";
import { ListingArt, Logo, timeAgo } from "@/components/bits";
import { useUi } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { CATEGORIES, KINDS, areasText, categoryShort, priceText } from "@/lib/catalog";
import { allListings, allProfiles, savedIds, toggleSaved } from "@/lib/hub";

const TABS = [["all", "For you"], ["verified", "Verified only"], ["new", "New this week"], ["digital", "Digital products"], ["portfolio", "Past work"]];
const ART = { delivery: ["#1e3a8a", "#3b82f6"], payments: ["#064e3b", "#10b981"], photography: ["#4c1d95", "#8b5cf6"], "web-design": ["#1e1b4b", "#6366f1"], marketing: ["#831843", "#ec4899"], accounting: ["#0f172a", "#475569"], printing: ["#7c2d12", "#ea580c"], installation: ["#164e63", "#06b6d4"] };
const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const rank = (p) => (p.verifiedAt ? 1000 : 0) + (p.ratingAvg || 0) * 20 + (p.jobsDone || 0);

export default function DiscoverPage() {
  const me = useMe();
  const { toast } = useUi();
  const [data, setData] = useState({ profiles: [], listings: [], ready: false });
  const [tab, setTab] = useState("all");
  const [saved, setSaved] = useState([]);
  useEffect(() => { Promise.all([allProfiles(), allListings()]).then(([profiles, listings]) => setData({ profiles, listings, ready: true })).catch(() => setData((d) => ({ ...d, ready: true }))); }, []);
  useEffect(() => { if (me.user) savedIds().then(setSaved).catch(() => {}); }, [me.user]);

  const byId = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.businessId, p])), [data.profiles]);
  const weekAgo = Date.now() - 7 * 86400000;
  const posts = data.listings.filter((l) => {
    const p = byId[l.businessId]; if (!p) return false;
    if (tab === "verified") return Boolean(p.verifiedAt);
    if (tab === "new") return new Date(l.createdAt).getTime() > weekAgo;
    if (tab === "digital") return l.kind === "digital";
    if (tab === "portfolio") return l.kind === "portfolio";
    return true;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || rank(byId[b.businessId]) - rank(byId[a.businessId]));
  const mine = me.business?.id;
  const suggest = data.profiles.filter((p) => !p.isPlugnet && p.businessId !== mine && !saved.includes(p.businessId)).sort((a, b) => rank(b) - rank(a)).slice(0, 4);

  const save = async (p) => {
    if (!me.user) { toast("Sign in to save providers."); return; }
    try { const on = await toggleSaved(p.businessId); setSaved((s) => on ? [...s, p.businessId] : s.filter((x) => x !== p.businessId)); toast(on ? `Saved ${p.displayName}` : `Removed ${p.displayName}`); } catch (e) { toast(e.message); }
  };

  return <div className="with-aside">
    <div>
      <div className="page-head"><div><h1>{me.user?.firstName ? `${hello()}, ${me.user.firstName}` : "Discover"}</h1><p>What Lagos businesses are offering on the Hub right now.</p></div></div>
      <div className="chips" role="group" aria-label="Show" style={{ marginBottom: 18 }}>{TABS.map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
      {!data.ready ? <p role="status">Loading…</p> : posts.length === 0 ? (data.listings.length === 0 ? <div className="empty-state"><b>Nothing on the Hub yet.</b>Be the first: add your business and list what you offer.<p><Link className="btn primary" href="/me/listings/new">List a service</Link></p></div> : <div className="empty-state"><b>Nothing here yet.</b>Try another tab, or search for what you need.</div>) :
        <div className="feed">{posts.slice(0, 30).map((l) => { const p = byId[l.businessId]; const on = saved.includes(p.businessId); return <article key={l.id} className="post">
          <div className="post-head"><Logo profile={p} size="sm" /><div><b><Link href={`/p/${p.slug}`}>{p.displayName}</Link>{p.verifiedAt && <span className="ok" title="Verified business"><Icon name="shield" size={15} /></span>}</b><small>{KINDS[l.kind]} · {categoryShort(l.category)} · {areasText(l.areas)} · {timeAgo(l.createdAt)}</small></div></div>
          <h2><Link href={`/l/${l.id}`}>{l.title}</Link></h2>
          {l.description && <p>{l.description}</p>}
          <div className="post-pics">{(l.photos?.length ? l.photos.slice(0, 3) : [null]).map((src, i) => <ListingArt key={i} listing={l} src={src || undefined} />)}</div>
          <div className="post-foot">
            {l.kind !== "portfolio" && <span className="price">{priceText(l)}</span>}
            {p.ratingCount > 0 && <span><Icon name="star" size={14} /> {Number(p.ratingAvg).toFixed(1)} · {p.jobsDone} job{p.jobsDone === 1 ? "" : "s"}</span>}
            <span className="acts">
              {p.businessId !== mine && <button type="button" className="btn small" aria-pressed={on} onClick={() => save(p)}><Icon name="heart" size={14} />{on ? "Saved" : "Save"}</button>}
              {p.businessId !== mine && <Link className="btn small primary" href={`/request/new?to=${p.slug}&listing=${l.id}`}><Icon name="send" size={14} />Connect</Link>}
            </span>
          </div>
        </article>; })}</div>}
    </div>
    <aside aria-label="More on the Hub">
      <div className="ai-card">
        <span className="ai-kicker"><PlugAIMark size={16} />Plug AI <span className="ai-soon">Coming soon</span></span>
        <b>Tell Plug AI what you need. It will find the right people and write the request.</b>
        <Link className="ai-try" href="/plug-ai">e.g. a rider for Lekki to Ikeja, daily<i><Icon name="go" size={15} /></i></Link>
      </div>
      {suggest.length > 0 && <><div className="aside-title"><h2>Suggested for you</h2><Link href="/search?view=providers">See all</Link></div>
        <div className="sugg">{suggest.map((p) => <div key={p.businessId} className="sugg-row"><Logo profile={p} size="sm" /><div><b>{p.displayName}</b><small>{categoryShort(p.category)} · {areasText(p.areas)}</small></div><Link className="connect" href={`/p/${p.slug}`}>View</Link></div>)}</div></>}
      <div className="aside-title"><h2>Browse categories</h2><Link href="/search">All {CATEGORIES.length}</Link></div>
      <div className="cat-tiles">{CATEGORIES.filter((c) => ART[c.id]).slice(0, 6).map((c) => <Link key={c.id} className="cat-tile" href={`/search?category=${c.id}`} style={{ "--a1": ART[c.id][0], "--a2": ART[c.id][1] }}><Icon name={c.icon} size={22} />{c.short}</Link>)}</div>
    </aside>
  </div>;
}
