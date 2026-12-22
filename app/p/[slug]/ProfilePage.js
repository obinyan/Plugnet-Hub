"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Badges, ListingArt, ListingCard, Logo, ReportButton, Stars, timeAgo } from "@/components/bits";
import { useUi } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { areasText, categoryName } from "@/lib/catalog";
import { profileBySlug, replyReview, savedIds, toggleSaved } from "@/lib/hub";

export default function ProfilePage({ slug }) {
  const me = useMe();
  const { toast } = useUi();
  const [data, setData] = useState(undefined);
  const [saved, setSaved] = useState(false);
  const [replyFor, setReplyFor] = useState(null);
  const [reply, setReply] = useState("");
  const load = () => profileBySlug(slug).then((d) => { setData(d); if (d) document.title = `${d.profile.displayName} · The Hub`; }).catch(() => setData(null));
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me.user && data?.profile) savedIds().then((ids) => setSaved(ids.includes(data.profile.businessId))).catch(() => {}); }, [me.user, data?.profile]); // eslint-disable-line react-hooks/exhaustive-deps

  if (data === undefined) return <p role="status">Loading…</p>;
  if (data === null) return <div className="empty-state"><b>That profile isn't on the Hub.</b>It may have been renamed or hidden. <p><Link className="btn" href="/search">Find services</Link></p></div>;
  const { profile: p, listings, reviews } = data;
  const mine = me.businesses.some((b) => b.id === p.businessId);
  const canManage = me.businesses.some((b) => b.id === p.businessId && ["owner", "admin"].includes(b.role));
  const services = listings.filter((l) => l.kind !== "portfolio" && (l.status === "live" || mine));
  const work = listings.filter((l) => l.kind === "portfolio" && (l.status === "live" || mine));
  const save = async () => {
    if (!me.user) { window.location.href = `/login?next=/p/${slug}`; return; }
    try { const now = await toggleSaved(p.businessId); setSaved(now); toast(now ? "Saved. Find it under My Hub > Saved." : "Removed from saved"); } catch (e) { toast(e.message); }
  };
  const sendReply = async (e) => { e.preventDefault(); try { await replyReview(replyFor, reply); setReplyFor(null); setReply(""); toast("Reply posted"); load(); } catch (err) { toast(err.message); } };

  return <>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/search">Find services</Link><span>/</span><Link href={`/search?category=${p.category}`}>{categoryName(p.category)}</Link><span>/</span><span>{p.displayName}</span></nav>
    {mine && <p className="notice info">This is your business's Hub profile{p.status !== "active" ? ` (${p.status}: the public can't see it)` : ""}. <Link href="/me/profile" style={{ color: "var(--link)" }}>Edit it</Link>.</p>}
    <section className="prof-head glass">
      <div className="prof-cover" aria-hidden="true"><ListingArt listing={[...work, ...services].find((l) => l.photos?.length) || { category: p.category }} /></div>
      <Logo profile={p} size="lg" />
      <div style={{ minWidth: 0, flex: "1 1 320px" }}>
        <h1>{p.displayName}</h1>
        {p.headline && <p className="headline">{p.headline}</p>}
        <div className="badges"><Badges profile={p} /><Stars avg={p.ratingAvg} count={p.ratingCount} />{p.jobsDone > 0 && <span className="badge muted">{p.jobsDone} job{p.jobsDone === 1 ? "" : "s"} done on the Hub</span>}</div>
      </div>
      <div className="actions">
        {!mine && <Link className="btn primary" href={`/request/new?to=${p.slug}`}><Icon name="send" size={16} />Send a connect request</Link>}
        {!mine && <button type="button" className="btn" aria-pressed={saved} onClick={save}><Icon name="heart" size={16} />{saved ? "Saved" : "Save"}</button>}
      </div>
    </section>

    <div className="prof-grid">
      <div className="grid">
        {p.about && <section className="card glass"><h2>About</h2><p className="prose">{p.about}</p></section>}
        <section aria-labelledby="svc"><div className="section-head"><h2 id="svc" style={{ fontSize: 22 }}>{p.isPlugnet ? "Themes, services and products" : "Services"}</h2></div>
          {services.length ? <div className="card-grid">{services.map((l) => <ListingCard key={l.id} l={l} showStatus={mine && l.status !== "live"} />)}</div> : <div className="empty-state">No services listed yet.</div>}
        </section>
        {work.length > 0 && <section aria-labelledby="work"><div className="section-head"><h2 id="work" style={{ fontSize: 22 }}>Past work</h2></div><div className="card-grid">{work.map((l) => <ListingCard key={l.id} l={l} showStatus={mine && l.status !== "live"} />)}</div></section>}
        <section className="card glass" aria-labelledby="rev">
          <h2 id="rev">Reviews</h2>
          <p className="sub">Only businesses that finished a job through the Hub can review. {p.ratingCount ? `${p.ratingAvg} out of 5 from ${p.ratingCount}.` : ""}</p>
          {reviews.length === 0 ? <p className="sub" style={{ margin: 0 }}>No reviews yet.</p> : reviews.map((r) => <article key={r.id} className="review">
            <header><span><b>{r.fromName}</b> · {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span><span>{timeAgo(r.createdAt)}</span></header>
            {r.body && <p>{r.body}</p>}
            {r.reply && <p className="reply"><b>{p.displayName} replied:</b> {r.reply}</p>}
            <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
              {canManage && !r.reply && (replyFor === r.id ? null : <button type="button" className="link-btn" onClick={() => { setReplyFor(r.id); setReply(""); }}>Reply</button>)}
              {!mine && <ReportButton kind="review" id={r.id} signedIn={Boolean(me.user)} label="Report review" />}
            </div>
            {replyFor === r.id && <form onSubmit={sendReply} style={{ marginTop: 10 }}><label className="field"><span>Your public reply (one only)</span><textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1000} required /></label><div className="card-actions"><button type="button" className="btn small" onClick={() => setReplyFor(null)}>Cancel</button><button className="btn small primary" type="submit">Post reply</button></div></form>}
          </article>)}
        </section>
      </div>
      <aside className="grid">
        <section className="card glass"><h2>Details</h2>
          <ul className="facts" style={{ marginTop: 12 }}>
            <li><Icon name="layers" size={16} />{categoryName(p.category)}</li>
            <li><Icon name="pin" size={16} />Serves {areasText(p.areas)}</li>
            {p.verifiedAt && <li><Icon name="badge" size={16} />{p.verifiedVia === "customer" ? "Verified: a PlugNet product customer for 3+ months" : "Verified: CAC registration checked by PlugNet"}</li>}
            {p.phoneCheckedAt && <li><Icon name="phone" size={16} />Business phone number checked</li>}
            <li><Icon name="clock" size={16} />On the Hub since {new Date(p.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</li>
          </ul>
        </section>
        <section className="card glass"><h2>Contact</h2>
          <p className="hidden-contact"><Icon name="lock" size={14} /> Phone, WhatsApp and email appear once {p.displayName} accepts your connect request. That keeps both sides safe from spam and cold calls.</p>
          {!mine && <p style={{ marginTop: 12 }}><Link className="btn primary block" href={`/request/new?to=${p.slug}`}>Send a connect request</Link></p>}
        </section>
        {!mine && <p style={{ textAlign: "center" }}><ReportButton kind="profile" id={p.businessId} signedIn={Boolean(me.user)} label="Report this business" /></p>}
      </aside>
    </div>
  </>;
}
