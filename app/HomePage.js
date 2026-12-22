"use client";
// The landing page (redesign): floating providers, search, gallery strip, featured carousel,
// how it works, Plug AI and the "list your business" band.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import PlugAIMark from "@/components/PlugAIMark";
import { ListingArt, Logo } from "@/components/bits";
import { CATEGORIES, areasText, categoryShort } from "@/lib/catalog";
import { SAMPLE_MODE } from "@/lib/config";
import { EXAMPLE_FEATURED, EXAMPLE_MATCHES, EXAMPLE_PEOPLE, EXAMPLE_WORK } from "@/lib/examples";
import { allListings, allProfiles } from "@/lib/hub";

// Where the floating provider pictures sit around the headline (desktop), as % of the hero box.
const SPOTS = [
  { l: 7, t: 22, s: 92 }, { l: 18, t: 46, s: 150 }, { l: 5, t: 66, s: 110 }, { l: 33, t: 14, s: 120 }, { l: 44, t: 4, s: 200 },
  { l: 60, t: 34, s: 160 }, { l: 74, t: 10, s: 104 }, { l: 81, t: 46, s: 140 }, { l: 89, t: 8, s: 80 },
];
const rank = (p) => (p.verifiedAt ? 1000 : 0) + (p.ratingAvg || 0) * 20 + (p.jobsDone || 0);

// Each bubble floats slowly on its own path and pace (see .bubble in shell.css).
const float = (i) => ({ "--fd": `${18 + (i % 4) * 4}s`, "--fdelay": `-${(i * 3.7) % 20}s`, animationName: i % 2 ? "hubFloatB" : "hubFloatA" });

function Bubble({ p, spot, i = 0 }) {
  const pic = p.logoUrl;
  if (p.example) return <Link href={`/search?category=${p.category}`} className="bubble" style={{ left: `${spot.l}%`, top: `${spot.t}%`, width: spot.s, height: spot.s, ...float(i) }} aria-label={p.name}><ListingArt listing={{ category: p.category }} /><i aria-hidden="true">+</i></Link>;
  return <Link href={`/p/${p.slug}`} className="bubble" style={{ left: `${spot.l}%`, top: `${spot.t}%`, width: spot.s, height: spot.s, ...float(i) }} aria-label={`${p.displayName}, ${categoryShort(p.category)}`}>
    {pic ? <img src={pic} alt="" /> : <ListingArt listing={{ category: p.category }} />}
    <i aria-hidden="true">+</i>
  </Link>;
}

export default function HomePage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [data, setData] = useState({ profiles: [], listings: [], ready: false });
  const [pick, setPick] = useState(0);
  useEffect(() => { Promise.all([allProfiles(), allListings()]).then(([profiles, listings]) => setData({ profiles, listings, ready: true })).catch(() => setData((d) => ({ ...d, ready: true }))); }, []);

  const byId = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.businessId, p])), [data.profiles]);
  const realPeople = useMemo(() => data.profiles.filter((p) => !p.isPlugnet).sort((a, b) => rank(b) - rank(a)), [data.profiles]);
  // Preview mode with an empty Hub: show the design's example content (see lib/examples.js).
  const demo = SAMPLE_MODE && data.ready && realPeople.length === 0;
  const people = demo ? EXAMPLE_PEOPLE.map((x, i) => ({ ...x, example: true, businessId: `ex-${i}` })) : realPeople;
  const featured = demo
    ? EXAMPLE_FEATURED.map((x, i) => ({ key: `exf-${i}`, href: `/search?category=${x.category}`, profile: { displayName: x.displayName }, name: x.displayName, sub: `${categoryShort(x.category)} · ${x.where}`, headline: x.headline, rating: x.rating, jobs: x.jobs, verified: x.verified }))
    : realPeople.slice(0, 6).map((p) => ({ key: p.businessId, href: `/p/${p.slug}`, profile: p, name: p.displayName, sub: `${categoryShort(p.category)} · ${areasText(p.areas)}`, headline: p.headline, rating: p.ratingCount > 0 ? p.ratingAvg : null, jobs: p.jobsDone, verified: Boolean(p.verifiedAt) }));
  const topReal = realPeople.find((p) => p.ratingCount > 0);
  const top = demo ? { ratingAvg: 4.9, jobsDone: 128 } : topReal;
  const work = demo
    ? EXAMPLE_WORK.map((x, i) => ({ id: `exw-${i}`, example: true, category: x.category, title: `${x.title}, ${x.where}` }))
    : data.listings.filter((l) => byId[l.businessId] && !byId[l.businessId].isPlugnet);
  const rowA = work.filter((_, i) => i % 2 === 0), rowB = work.filter((_, i) => i % 2 === 1);
  const search = (e) => { e.preventDefault(); router.push(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); };
  const at = (i) => featured[(i + featured.length) % featured.length];
  const tile = (l, key) => { if (l.example) return <Link key={key} href={`/search?category=${l.category}`} className="tile" tabIndex={-1}><ListingArt listing={l} /><span><b>{l.title}</b></span></Link>; const p = byId[l.businessId]; return <Link key={key} href={`/l/${l.id}`} className="tile" tabIndex={-1}><ListingArt listing={l} /><span><b>{l.title}</b>{p?.displayName}</span></Link>; };

  return <>
    <section className="lp-hero" aria-labelledby="lp-title">
      <div className={`lp-cloud${data.ready && people.length === 0 ? " no-people" : ""}`} aria-hidden={!data.ready}>
        {people.slice(0, SPOTS.length).map((p, i) => <Bubble key={p.businessId} p={p} spot={SPOTS[i]} i={i} />)}
        {top && <div className="lp-chip" style={{ left: "21%", top: "10%" }}><i className="gold">★</i><span><small>Rated by clients</small><b>{Number(top.ratingAvg).toFixed(1)} · {top.jobsDone} job{top.jobsDone === 1 ? "" : "s"} done</b></span></div>}
        <div className="lp-chip" style={{ left: "66%", top: "78%" }}><i className="green"><Icon name="check" size={15} /></i><span><small>Checked by PlugNet</small><b>Verified businesses first</b></span></div>
        <div className="lp-chip" style={{ left: "74%", top: "-4%" }}><i className="violet"><Icon name="lock" size={15} /></i><span><small>Your number stays private</small><b>until you both agree</b></span></div>
        {[[33, 62, "#8f7dff", 18], [73, 42, "#4f8bff", 14], [4, 44, "#4f8bff", 16], [96, 34, "#8f7dff", 20], [42, 78, "#b9abff", 12]].map(([l, t, c, s], i) => <svg key={i} className="spark" style={{ left: `${l}%`, top: `${t}%` }} width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill={c} /></svg>)}
      </div>
      <div className="lp-copy">
        <h1 id="lp-title">Find the people who keep <br />your business moving</h1>
        <p>Riders, photographers, web designers, accountants and more: checked Lagos businesses you can reach in one connect request.</p>
        <form className="lp-search" role="search" onSubmit={search}>
          <Icon name="search" size={20} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you need? e.g. same-day delivery in Lekki" aria-label="What do you need?" />
          <button type="submit" className="btn primary">Find services</button>
        </form>
        <div className="chips lp-cats">{CATEGORIES.slice(0, 6).map((c) => <Link key={c.id} className="chip" href={`/search?category=${c.id}`}>{c.short}</Link>)}</div>
      </div>
    </section>

    {work.length > 0 && <section className="lp-section lp-gallery" aria-labelledby="lp-work">
      <div className="lp-head"><h2 id="lp-work">See the work, then meet the people</h2><Link className="btn" href="/gallery">Open the gallery <Icon name="go" size={16} /></Link></div>
      <div className="drift">
        <div className="drift-row">{[...rowA, ...rowA].map((l, i) => tile(l, `a${i}`))}</div>
        {rowB.length > 2 && <div className="drift-row rev">{[...rowB, ...rowB].map((l, i) => tile(l, `b${i}`))}</div>}
      </div>
    </section>}

    {featured.length > 0 && <section className="lp-section lp-featured" aria-labelledby="lp-feat">
      <div className="lp-head center"><p className="lp-kicker">Featured this week</p><h2 id="lp-feat">Verified, well rated, ready to work</h2></div>
      <div className="feature-row">
        <button type="button" aria-label="Previous" onClick={() => setPick(pick - 1)}><Icon name="left" size={18} /></button>
        {[-1, 0, 1].map((d) => { const f = at(pick + d); return f && <Link key={`${d}-${f.key}`} href={f.href} className={`fcard ${d === 0 ? "on" : ""}`} tabIndex={d === 0 ? 0 : -1} aria-hidden={d !== 0}>
          <Logo profile={f.profile} size={d === 0 ? "lg" : ""} />
          <b>{f.name}</b><small>{f.sub}</small>
          {d === 0 && f.headline && <p>{f.headline}</p>}
          <div className="chips">{f.rating != null && <span className="mini">★ {Number(f.rating).toFixed(1)}</span>}{f.jobs > 0 && <span className="mini">{f.jobs} jobs</span>}{f.verified && <span className="mini ok">Verified</span>}</div>
          {d === 0 && <span className="btn small white-btn">Send a connect request</span>}
        </Link>; })}
        <button type="button" aria-label="Next" onClick={() => setPick(pick + 1)}><Icon name="right" size={18} /></button>
      </div>
    </section>}

    <section className="lp-section lp-steps" aria-label="How it works">
      {[["Find a provider", "Search by service and area. Verified businesses come first."], ["Send a connect request", "Say what you need. They have 3 days to accept or decline."], ["Talk, agree, review", "Their phone and WhatsApp open once they accept. Leave a review after the job."]].map(([t, d], i) => <div key={t} className="lp-step"><i>{i + 1}</i><b>{t}</b><p>{d}</p></div>)}
    </section>

    <section id="plug-ai" className="lp-section lp-ai" aria-labelledby="lp-ai">
      <div className="lp-ai-copy">
        <p className="lp-kicker ai"><PlugAIMark size={16} />Plug AI <span className="ai-soon">Coming soon</span></p>
        <h2 id="lp-ai">Not sure who you need? Ask Plug AI.</h2>
        <p>Describe the job in your own words. Plug AI will find verified providers near you and write your connect request for you. It's the same Plug AI coming to Flowbase, PulseNet and A-set.</p>
        <div className="lp-ai-btns"><Link className="btn primary" href="/plug-ai"><PlugAIMark size={17} color="#070927" accent="#070927" accentOpacity={0.55} />Try Plug AI</Link><a className="btn" href="https://plugnetwebenterprise.com.ng/products.html#plug-ai">Meet Plug AI</a></div>
      </div>
      <div className="lp-ai-demo" aria-label="Example of a Plug AI conversation">
        <span className="ai-soon demo-tag">Preview</span>
        <div className="ai-msg me"><p>I need someone to shoot 20 products for my Instagram store in Lekki. Budget around ₦80,000.</p></div>
        <div className="ai-msg"><span className="ai-av"><PlugAIMark size={18} color="#070927" accent="#070927" accentOpacity={0.55} /></span><p>Here are verified photographers who fit your budget. Want me to write the request?</p></div>
        {demo ? EXAMPLE_MATCHES.map((m) => <div key={m.displayName} className="ai-match"><Logo profile={m} size="sm" /><span><b>{m.displayName}</b><small>{m.meta}</small></span><em className="ai-price">{m.price}</em></div>)
          : data.profiles.filter((p) => p.category === "photography").slice(0, 2).map((p) => <div key={p.businessId} className="ai-match"><Logo profile={p} size="sm" /><span><b>{p.displayName}</b><small>{p.ratingCount ? `★ ${Number(p.ratingAvg).toFixed(1)} · ` : ""}{areasText(p.areas)}</small></span></div>)}
      </div>
    </section>

    <section className="lp-section lp-band">
      <div><h2>Do the work? Get found on the Hub.</h2><p>Free to join with your PlugNet ID. List up to 50 services and show your past work.</p></div>
      <Link className="btn white-btn" href="/me">List your business</Link>
    </section>
  </>;
}
