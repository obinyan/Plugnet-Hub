"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Badges, ListingArt, Logo, ReportButton, Stars, Status } from "@/components/bits";
import { useMe } from "@/components/useMe";
import { KINDS, areasText, categoryName, priceText } from "@/lib/catalog";
import { getListing } from "@/lib/hub";

export default function ListingPage({ id }) {
  const me = useMe();
  const [data, setData] = useState(undefined);
  const [pic, setPic] = useState(0);
  useEffect(() => { getListing(id).then((d) => { setData(d); if (d) document.title = `${d.listing.title} · The Hub`; }).catch(() => setData(null)); }, [id]);
  if (data === undefined) return <p role="status">Loading…</p>;
  if (data === null) return <div className="empty-state"><b>That listing isn't available.</b>It may have been archived or is waiting for PlugNet's check.<p><Link className="btn" href="/search">Find services</Link></p></div>;
  const { listing: l, profile: p } = data;
  const mine = me.businesses.some((b) => b.id === l.businessId);
  const isDemo = l.link && /\/demos\//.test(l.link);

  return <>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/search">Find services</Link><span>/</span><Link href={`/search?category=${l.category}`}>{categoryName(l.category)}</Link><span>/</span><Link href={`/p/${p.slug}`}>{p.displayName}</Link></nav>
    {mine && <p className="notice info">This is your listing. <Status value={l.status} /> {l.reviewNote && <>PlugNet's note: {l.reviewNote} </>}<Link href={`/me/listings/${l.id}`} style={{ color: "var(--link)" }}>Edit it</Link>.</p>}
    <div className="prof-grid" style={{ marginTop: 0 }}>
      <div>
        <ListingArt listing={l} src={l.photos[pic]} className="gallery-main" />
        {l.photos.length > 1 && <div className="thumbs">{l.photos.map((src, i) => <button key={src} type="button" aria-pressed={i === pic} onClick={() => setPic(i)} aria-label={`Picture ${i + 1}`}><img src={src} alt="" /></button>)}</div>}
        <section className="card glass" style={{ marginTop: 18 }}><h2>About this {l.kind === "portfolio" ? "work" : l.kind === "digital" ? "product" : "service"}</h2><p className="prose">{l.description || "No description yet."}</p></section>
      </div>
      <aside className="grid">
        <section className="card glass">
          <span className="lcard-kind">{KINDS[l.kind]} · {categoryName(l.category)}</span>
          <h1 style={{ margin: "8px 0 4px", fontSize: 28, letterSpacing: "-.02em" }}>{l.title}</h1>
          {l.kind !== "portfolio" && <p className="price-big">{priceText(l)}</p>}
          <ul className="facts"><li><Icon name="pin" size={16} />{areasText(l.areas)}</li></ul>
          <div className="grid" style={{ gap: 10, marginTop: 16 }}>
            {!mine && l.kind !== "portfolio" && <Link className="btn primary block" href={`/request/new?to=${p.slug}&listing=${l.id}`}><Icon name="send" size={16} />{l.kind === "digital" ? "Request this" : "Send a connect request"}</Link>}
            {l.link && <a className="btn block" href={l.link} target="_blank" rel="noopener noreferrer"><Icon name="external" size={16} />{isDemo ? "Try the live demo" : "Open the link"}</a>}
          </div>
        </section>
        <Link href={`/p/${p.slug}`} className="pcard glass">
          <header><Logo profile={p} /><div><h3>{p.displayName}</h3><small>{areasText(p.areas)}</small></div></header>
          {p.headline && <p>{p.headline}</p>}
          <footer><Badges profile={p} small /><Stars avg={p.ratingAvg} count={p.ratingCount} /></footer>
        </Link>
        {!mine && <p style={{ textAlign: "center" }}><ReportButton kind="listing" id={l.id} signedIn={Boolean(me.user)} label="Report this listing" /></p>}
      </aside>
    </div>
  </>;
}
