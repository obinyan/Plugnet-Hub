"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { useMeArea } from "@/components/MeShell";
import { Notice, useUi } from "@/components/ui";
import { AREAS, CATEGORIES, slugify } from "@/lib/catalog";
import { SAMPLE_MODE } from "@/lib/config";
import { confirmPhone, getContacts, getVerification, requestVerification, saveContacts, saveProfile, sendPhoneCode } from "@/lib/hub";

export default function ProfileEditor() {
  const me = useMeArea();
  const b = me.business; const p = b.hub;
  const manager = ["owner", "admin"].includes(b.role);
  const { toast } = useUi();
  const [form, setForm] = useState(() => ({ displayName: p?.displayName || b.name, slug: p?.slug || slugify(b.name), headline: p?.headline || "", about: p?.about || "", category: p?.category || "delivery", areas: p?.areas || ["lagos-all"], status: p?.status || "active" }));
  const [contacts, setContacts] = useState({ phone: "", whatsapp: "", email: "", website: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (p) getContacts(b.id).then((c) => c && setContacts(c)).catch(() => {}); }, [b.id, p]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleArea = (id) => setForm((f) => ({ ...f, areas: f.areas.includes(id) ? f.areas.filter((a) => a !== id) : [...f.areas, id] }));

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await saveProfile(b.id, form);
      if (p) await saveContacts(b.id, contacts);
      await me.reload(); toast(p ? "Profile saved" : "Your Hub profile is ready");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (!manager) return <p className="notice info">Only the owner or an admin of {b.name} can change its Hub profile.</p>;
  return <div className="grid two">
    <form className="card glass" onSubmit={save}>
      <h2>{p ? "Hub profile" : `Create a Hub profile for ${b.name}`}</h2>
      <p className="sub">This is what businesses see when they find you. Keep it short and specific.</p>
      <Notice kind="error">{error}</Notice>
      <label className="field"><span>Business name on the Hub</span><input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value, slug: p ? form.slug : slugify(e.target.value) })} maxLength={120} required /></label>
      <label className="field"><span>Web address</span><input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} maxLength={60} required /><small>hub.plugnetwebenterprise.com.ng/p/{form.slug || "…"}</small></label>
      <label className="field"><span>One-line summary</span><input value={form.headline} onChange={set("headline")} maxLength={140} placeholder="e.g. Same-day bike delivery for online stores" /></label>
      <label className="field"><span>About your business</span><textarea value={form.about} onChange={set("about")} maxLength={3000} placeholder="What you do, for whom, how fast, and what makes you reliable." /><small>Don't put phone numbers or emails here. They're shared when you accept a request.</small></label>
      <label className="field"><span>Main service</span><select value={form.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <fieldset className="field" style={{ border: 0, padding: 0 }}><span style={{ color: "var(--soft)", fontSize: 13, fontWeight: 600 }}>Areas you serve</span>
        <div className="chips">{AREAS.map((a) => <label key={a.id}><input type="checkbox" checked={form.areas.includes(a.id)} onChange={() => toggleArea(a.id)} />{a.name}</label>)}</div>
      </fieldset>
      {p && <>
        <h2 style={{ marginTop: 18 }}>Contact details</h2>
        <p className="sub">Shown only to businesses whose connect request you accept, and to those you send requests to once they accept.</p>
        <div className="field-row">
          <label className="field"><span>WhatsApp</span><input value={contacts.whatsapp} onChange={(e) => setContacts({ ...contacts, whatsapp: e.target.value })} placeholder="+234" maxLength={30} /></label>
          <label className="field"><span>Email</span><input type="email" value={contacts.email} onChange={(e) => setContacts({ ...contacts, email: e.target.value })} maxLength={200} /></label>
        </div>
        <label className="field"><span>Website (optional)</span><input value={contacts.website} onChange={(e) => setContacts({ ...contacts, website: e.target.value })} placeholder="https://" maxLength={300} /></label>
        <label className="field"><span>Who can see your profile</span><select value={form.status} onChange={set("status")} disabled={form.status === "removed"}><option value="active">Everyone (shown in search)</option><option value="hidden">Hidden (only your team)</option></select></label>
      </>}
      <div className="card-actions"><button className="btn primary" type="submit" disabled={busy}>{busy ? "Saving…" : p ? "Save changes" : "Create profile"}</button>{p && <Link className="btn" href={`/p/${p.slug}`}>See public profile</Link>}</div>
    </form>
    {p && <div className="grid"><PhoneCheck b={b} p={p} reload={me.reload} phone={contacts.phone} /><Verify b={b} p={p} reload={me.reload} /></div>}
  </div>;
}

function PhoneCheck({ b, p, reload, phone }) {
  const { toast } = useUi();
  const [number, setNumber] = useState(phone || "");
  const [sent, setSent] = useState(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (phone) setNumber(phone); }, [phone]);
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setMsg({ kind: "", text: "" });
    try { const r = await sendPhoneCode(b.id, number); setSent(r); setMsg({ kind: "info", text: r.sampleCode ? `Sample mode: your code is ${r.sampleCode}.` : `We texted a 6-digit code to ${number}. It works for 15 minutes.` }); }
    catch (err) { setMsg({ kind: /call this number/.test(err.message) ? "info" : "error", text: err.message }); } finally { setBusy(false); }
  };
  const confirm = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const ok = await confirmPhone(b.id, code); if (ok) { toast("Phone number checked"); await reload(); } else setMsg({ kind: "error", text: "That code isn't right. Check the text and try again." }); }
    catch (err) { setMsg({ kind: "error", text: err.message }); } finally { setBusy(false); }
  };
  return <section className="card glass" id="phone">
    <h2><Icon name="phone" size={17} /> Phone check</h2>
    {p.phoneCheckedAt ? <p className="sub" style={{ margin: 0 }}>Checked on {new Date(p.phoneCheckedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}{phone ? ` (${phone})` : ""}. You can send and accept connect requests. To change the number, check the new one below.</p>
      : <p className="sub">Needed before you can send or accept connect requests. It shows customers there's a real business behind the profile.</p>}
    <Notice kind={msg.kind}>{msg.text}</Notice>
    {!sent ? <form onSubmit={send} className="inline-form"><label className="field"><span>Business phone number</span><input type="tel" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="+234 801 234 5678" required /></label><button className="btn" type="submit" disabled={busy}>Send code</button></form>
      : <form onSubmit={confirm} className="inline-form"><label className="field narrow"><span>6-digit code</span><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required /></label><button className="btn primary" type="submit" disabled={busy || code.length !== 6}>Check</button><button type="button" className="link-btn" onClick={() => { setSent(null); setCode(""); }}>Use another number</button></form>}
    {!SAMPLE_MODE && !p.phoneCheckedAt && <p className="sub" style={{ marginTop: 10, marginBottom: 0 }}>No text? PlugNet can call the number to check it instead. Email plugnetwebenterprise@gmail.com.</p>}
  </section>;
}

function Verify({ b, p, reload }) {
  const { toast } = useUi();
  const [ver, setVer] = useState(undefined);
  const [cac, setCac] = useState("");
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const load = () => getVerification(b.id).then(setVer).catch(() => setVer(null));
  useEffect(() => { load(); }, [b.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const ask = async (withCac) => {
    setBusy(true); setMsg({ kind: "", text: "" });
    try { const r = await requestVerification(b.id, withCac ? cac : ""); if (r === "verified") toast("Verified. The badge is on your profile."); else toast("Sent to PlugNet"); load(); await reload(); }
    catch (err) { setMsg({ kind: "error", text: err.message }); } finally { setBusy(false); }
  };
  return <section className="card glass" id="verify">
    <h2><Icon name="badge" size={17} /> Verified badge</h2>
    {p.verifiedAt ? <p className="sub" style={{ margin: 0 }}>{p.displayName} is verified{p.verifiedVia === "customer" ? " as a PlugNet product customer" : " with its CAC registration"}. Verified businesses show first in search.</p> : ver?.status === "pending" ? <p className="notice info">Your CAC number {ver.cacNumber} is with PlugNet. We usually check within two working days.</p> : <>
      <p className="sub">Verified businesses get a badge and show first in search. Two ways to get it:</p>
      {ver?.status === "rejected" && <p className="notice error">PlugNet couldn't confirm {ver.cacNumber}{ver.note ? `: ${ver.note}` : "."} Check the number and send it again.</p>}
      <Notice kind={msg.kind}>{msg.text}</Notice>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); ask(true); }}><label className="field"><span>CAC number</span><input value={cac} onChange={(e) => setCac(e.target.value)} placeholder="RC 1234567 or BN 3456789" required /></label><button className="btn" type="submit" disabled={busy}>Send to PlugNet</button></form>
      <p className="sub" style={{ margin: "14px 0 8px" }}>Or, if {b.name} has used Flowbase, PulseNet or A-set for 3 months or more:</p>
      <button type="button" className="btn small" onClick={() => ask(false)} disabled={busy}>Check my PlugNet products</button>
    </>}
  </section>;
}
