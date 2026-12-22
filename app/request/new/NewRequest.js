"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Badges, Logo, Stars } from "@/components/bits";
import { Notice, useUi } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { priceText } from "@/lib/catalog";
import { getSettings, myRequests, profileBySlug, sendRequest } from "@/lib/hub";

export default function NewRequest() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const { toast } = useUi();
  const slug = params.get("to") || "";
  const [target, setTarget] = useState(undefined);
  const [settings, setSettings] = useState(null);
  const [openCount, setOpenCount] = useState(0);
  const [f, setF] = useState({ listingId: params.get("listing") || "", need: "", budget: "", neededBy: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!me.loading && !me.user) router.replace(`/login?next=${encodeURIComponent(`/request/new?${params}`)}`); }, [me.loading, me.user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { profileBySlug(slug).then((d) => setTarget(d)).catch(() => setTarget(null)); getSettings().then(setSettings).catch(() => {}); }, [slug]);
  const sender = me.businesses.filter((b) => b.hub && ["owner", "admin"].includes(b.role));
  const [from, setFrom] = useState("");
  const fromId = from || (sender.find((b) => b.id === me.business?.id) || sender[0])?.id || "";
  const fromBiz = me.businesses.find((b) => b.id === fromId);
  useEffect(() => { if (fromId) myRequests(fromId).then((r) => setOpenCount(r.sent.filter((x) => x.status === "open").length)).catch(() => {}); }, [fromId]);

  if (me.loading || target === undefined) return <p role="status">Loading…</p>;
  if (!target) return <div className="empty-state"><b>That provider isn't on the Hub.</b><Link className="btn" href="/search">Find services</Link></div>;
  const p = target.profile;
  const services = target.listings.filter((l) => l.status === "live" && l.kind !== "portfolio");
  const today = new Date().toISOString().slice(0, 10);
  const blocked = !sender.length ? "no-profile" : !fromBiz?.hub?.phoneCheckedAt ? "no-phone" : fromBiz.id === p.businessId ? "self" : null;

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { const r = await sendRequest({ from: fromId, to: p.businessId, listingId: f.listingId || null, need: f.need, budget: f.budget, neededBy: f.neededBy || null }); toast(`Request sent to ${p.displayName}`); router.push(`/me/requests/${r.id}`); }
    catch (err) { setError(err.message); setBusy(false); }
  };

  return <div className="grid two">
    <form className="card glass" onSubmit={submit}>
      <h1 style={{ margin: "0 0 6px", fontSize: 28, letterSpacing: "-.02em" }}>Send a connect request</h1>
      <p className="sub">{p.displayName} has {settings?.answerDays || 3} days to answer. Your phone and email stay private until they accept.</p>
      {blocked === "no-profile" && <p className="notice info">To send requests, your business needs a Hub profile with its phone checked. <Link href="/me/profile" style={{ color: "var(--link)" }}>Create your Hub profile</Link> (it takes about three minutes).</p>}
      {blocked === "no-phone" && <p className="notice info">Check {fromBiz.name}'s phone number first, so {p.displayName} knows you're a real business. <Link href="/me/profile#phone" style={{ color: "var(--link)" }}>Check it now</Link>.</p>}
      {blocked === "self" && <p className="notice info">That's your own business. Switch to another business below.</p>}
      {openCount >= (settings?.maxOpenRequests || 5) && <p className="notice error">You have {openCount} open requests, the most allowed. Wait for answers or cancel one in <Link href="/me/requests" style={{ color: "var(--link)" }}>Requests</Link>.</p>}
      <Notice kind="error">{error}</Notice>
      {sender.length > 1 && <label className="field"><span>Sending as</span><select value={fromId} onChange={(e) => setFrom(e.target.value)}>{sender.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
      {services.length > 0 && <label className="field"><span>Which service? (optional)</span><select value={f.listingId} onChange={(e) => setF({ ...f, listingId: e.target.value })}><option value="">Not sure / something else</option>{services.map((l) => <option key={l.id} value={l.id}>{l.title} · {priceText(l)}</option>)}</select></label>}
      <label className="field"><span>What do you need?</span><textarea value={f.need} onChange={(e) => setF({ ...f, need: e.target.value })} minLength={10} maxLength={1500} required placeholder="e.g. A rider for about 40 orders a day, mostly Lekki and Ajah, Monday to Saturday." /><small>{f.need.length}/1500. Don't add your phone number: it's shared when they accept.</small></label>
      <div className="field-row">
        <label className="field"><span>Budget (optional)</span><input value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} maxLength={80} placeholder="e.g. ₦150,000 a month" /></label>
        <label className="field"><span>Needed by (optional)</span><input type="date" min={today} value={f.neededBy} onChange={(e) => setF({ ...f, neededBy: e.target.value })} /></label>
      </div>
      <div className="card-actions"><button className="btn primary" type="submit" disabled={busy || Boolean(blocked) || openCount >= (settings?.maxOpenRequests || 5)}><Icon name="send" size={16} />{busy ? "Sending…" : "Send request"}</button><Link className="btn" href={`/p/${p.slug}`}>Cancel</Link></div>
    </form>
    <aside className="grid">
      <Link href={`/p/${p.slug}`} className="pcard glass"><header><Logo profile={p} /><div><h3>{p.displayName}</h3><small>{p.headline}</small></div></header><footer><Badges profile={p} small /><Stars avg={p.ratingAvg} count={p.ratingCount} /></footer></Link>
      <section className="card glass"><h2>What happens next</h2><ol className="flow" style={{ marginTop: 10 }}>
        <li><i>1</i><div><b>They answer</b><span>Accept or decline within {settings?.answerDays || 3} days. No answer closes the request.</span></div></li>
        <li><i>2</i><div><b>You both see contacts</b><span>Phone, WhatsApp and email, plus messages in the Hub.</span></div></li>
        <li><i>3</i><div><b>Agree and pay directly</b><span>Agree the work in writing. Never pay a “registration fee”.</span></div></li>
        <li><i>4</i><div><b>Mark it done and review</b><span>Your review helps the next business.</span></div></li>
      </ol></section>
    </aside>
  </div>;
}
