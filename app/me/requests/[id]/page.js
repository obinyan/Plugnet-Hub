"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { useMeArea } from "@/components/MeShell";
import { Badges, Logo, ReportButton, Status, timeAgo, timeLeft } from "@/components/bits";
import { Notice, useUi } from "@/components/ui";
import { answerRequest, closeRequest, getRequest, leaveReview, sendMessage } from "@/lib/hub";

export default function RequestPage({ params }) {
  const { id } = use(params);
  const me = useMeArea();
  const { confirm, toast } = useUi();
  const [d, setD] = useState(undefined);
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const [declining, setDeclining] = useState(false);
  const [stars, setStars] = useState(0);
  const [review, setReview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const ids = me.businesses.map((b) => b.id);
  const load = () => getRequest(id, ids).then(setD).catch(() => setD(null));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [d?.messages?.length]);
  if (d === undefined) return <p role="status">Loading…</p>;
  if (!d) return <div className="empty-state"><b>Request not found.</b>It may belong to another of your businesses. <Link className="btn" href="/me/requests">Back to requests</Link></div>;

  const r = d.request; const other = d.iAsked ? d.to : d.from;
  const act = async (fn, okText) => { setBusy(true); setError(""); try { await fn(); if (okText) toast(okText); await load(); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  const send = (e) => { e.preventDefault(); if (!text.trim()) return; act(async () => { await sendMessage(r.id, text); setText(""); }); };
  const myReview = d.reviews.find((v) => v.fromBusiness === d.mySide);
  const theirReview = d.reviews.find((v) => v.fromBusiness !== d.mySide);

  return <div className="grid">
    <Link className="back" href="/me/requests"><Icon name="back" size={14} />All requests</Link>
    <section className="prof-head glass">
      <Logo profile={other} />
      <div style={{ flex: "1 1 300px", minWidth: 0 }}>
        <h1 style={{ fontSize: 26 }}>{d.iAsked ? `Your request to ${other.displayName}` : `Request from ${other.displayName}`}</h1>
        <div className="badges" style={{ marginTop: 6 }}><Status value={r.status} /><Badges profile={other} small /><span className="badge muted">Sent {timeAgo(r.createdAt)}</span>{r.status === "open" && <span className="badge warn">{timeLeft(r.expiresAt)} to answer</span>}</div>
      </div>
      <div className="actions"><Link className="btn small" href={`/p/${other.slug}`}>View {d.iAsked ? "provider" : "business"}</Link></div>
    </section>
    <Notice kind="error">{error}</Notice>
    <div className="prof-grid" style={{ marginTop: 0 }}>
      <div className="grid">
        <section className="card glass"><h2>What's needed</h2>
          {d.listing && <p className="sub" style={{ marginBottom: 8 }}>About: <Link href={`/l/${d.listing.id}`} style={{ color: "var(--link)" }}>{d.listing.title}</Link></p>}
          <p className="prose">{r.need}</p>
          <ul className="facts" style={{ marginTop: 12 }}>{r.budget && <li><Icon name="card" size={16} />Budget: {r.budget}</li>}{r.neededBy && <li><Icon name="clock" size={16} />Needed by {new Date(r.neededBy).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</li>}</ul>
          {r.status === "declined" && <p className="notice info" style={{ marginTop: 12 }}>{d.iAsked ? `${other.displayName} declined` : "You declined"}{r.declineReason ? `: “${r.declineReason}”` : "."}</p>}
          {r.status === "expired" && <p className="notice info" style={{ marginTop: 12 }}>This request closed because it wasn't answered within 3 days.{d.iAsked ? " Try another provider." : ""}</p>}
        </section>

        {["accepted", "done"].includes(r.status) && <section className="card glass" aria-labelledby="msgs"><h2 id="msgs">Messages</h2>
          <p className="sub">Keep the agreement here so either side can point to it. Never pay a “registration fee”.</p>
          <div className="thread" aria-live="polite">{d.messages.length === 0 ? <p className="sub" style={{ margin: 0 }}>No messages yet. Say hello and agree the details.</p> : d.messages.map((m) => <div key={m.id} className={`msg ${m.mine ? "mine" : ""}`}>{m.body}<small>{m.mine ? "You" : other.displayName} · {timeAgo(m.createdAt)}{!m.mine && <> · <ReportButton kind="message" id={m.id} signedIn label="Report" /></>}</small></div>)}<span ref={end} /></div>
          <form className="composer" onSubmit={send}><label className="sr-only" htmlFor="msg">Message</label><textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Write a message" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} /><button className="btn primary" type="submit" disabled={busy || !text.trim()} aria-label="Send message"><Icon name="send" size={16} /></button></form>
        </section>}

        {r.status === "done" && <section className="card glass"><h2>Reviews</h2>
          {myReview ? <p className="sub">You gave {other.displayName} {"★".repeat(myReview.rating)}{myReview.body ? `: “${myReview.body}”` : "."}</p> : d.canManage ? <form onSubmit={(e) => { e.preventDefault(); act(() => leaveReview(r.id, stars, review), "Review posted"); }}>
            <p className="sub">How did it go with {other.displayName}? Your review is public, and you can post one only.</p>
            <div className="star-pick" role="radiogroup" aria-label="Stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} aria-pressed={n <= stars} aria-label={`${n} star${n === 1 ? "" : "s"}`} onClick={() => setStars(n)}>★</button>)}</div>
            <label className="field"><span>What should other businesses know? (optional)</span><textarea value={review} onChange={(e) => setReview(e.target.value)} maxLength={1500} /></label>
            <button className="btn primary" type="submit" disabled={busy || !stars}>Post review</button>
          </form> : <p className="sub">An owner or admin of your business can review this job.</p>}
          {theirReview && <p className="sub" style={{ margin: "10px 0 0" }}>{other.displayName} gave you {"★".repeat(theirReview.rating)}{theirReview.body ? `: “${theirReview.body}”` : "."}</p>}
        </section>}
      </div>

      <aside className="grid">
        <section className="card glass"><h2>{r.status === "open" ? "Next step" : "Status"}</h2>
          {r.status === "open" && !d.iAsked && (d.canManage ? (declining
            ? <form onSubmit={(e) => { e.preventDefault(); act(() => answerRequest(r.id, false, reason), "Declined"); }}><label className="field"><span>Reason (optional, they'll see it)</span><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. We don't cover Ajah yet" /></label><div className="card-actions"><button type="button" className="btn small" onClick={() => setDeclining(false)}>Back</button><button className="btn small danger" type="submit" disabled={busy}>Decline</button></div></form>
            : <><p className="sub">Accepting shares your phone, WhatsApp and email with {other.displayName}, and theirs with you.</p><div className="card-actions"><button type="button" className="btn primary" disabled={busy} onClick={() => act(() => answerRequest(r.id, true), "Accepted. You can now message each other.")}>Accept</button><button type="button" className="btn" onClick={() => setDeclining(true)}>Decline</button></div></>)
            : <p className="sub">An owner or admin of your business can answer this request.</p>)}
          {r.status === "open" && d.iAsked && <><p className="sub">Waiting for {other.displayName} to answer ({timeLeft(r.expiresAt)}).</p>{d.canManage && <button type="button" className="btn small" disabled={busy} onClick={async () => { if (await confirm({ title: "Cancel this request?", message: `${other.displayName} won't be able to accept it. This frees one of your 5 open requests.`, confirmLabel: "Cancel request" })) act(() => closeRequest(r.id, false), "Request cancelled"); }}>Cancel request</button>}</>}
          {r.status === "accepted" && <><p className="sub">{d.iAsked ? `When ${other.displayName} has finished the job, mark it done. Then you can both leave a review.` : `${other.displayName} marks the job done when you've finished. Then you can both review.`}</p>{d.iAsked && d.canManage && <button type="button" className="btn primary" disabled={busy} onClick={async () => { if (await confirm({ title: "Mark the job done?", message: "Do this once the work is finished. You can't undo it, and it opens reviews for both sides.", confirmLabel: "Mark done" })) act(() => closeRequest(r.id, true), "Marked done. Leave a review below."); }}>Mark job done</button>}</>}
          {r.status === "done" && <p className="sub" style={{ margin: 0 }}>Finished {timeAgo(r.doneAt)}. Thanks for using the Hub.</p>}
          {["declined", "expired", "cancelled"].includes(r.status) && <p className="sub" style={{ margin: 0 }}>This request is closed.{d.iAsked ? <> <Link href="/search" style={{ color: "var(--link)" }}>Find another provider</Link>.</> : ""}</p>}
        </section>
        <section className="card glass"><h2>Contact details</h2>
          {d.contact ? <div className="contact-box">
            {d.contact.phone && <span><Icon name="phone" size={14} /> <a href={`tel:${d.contact.phone.replace(/\s/g, "")}`}>{d.contact.phone}</a></span>}
            {d.contact.whatsapp && <span><Icon name="chat" size={14} /> <a href={`https://wa.me/${d.contact.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp {d.contact.whatsapp}</a></span>}
            {d.contact.email && <span><Icon name="mail" size={14} /> <a href={`mailto:${d.contact.email}`}>{d.contact.email}</a></span>}
            {d.contact.website && <span><Icon name="globe" size={14} /> <a href={d.contact.website} target="_blank" rel="noopener noreferrer">{d.contact.website.replace(/^https?:\/\//, "")}</a></span>}
          </div> : <p className="hidden-contact"><Icon name="lock" size={14} /> {["accepted", "done"].includes(r.status) ? `${other.displayName} hasn't added contact details yet. Use the messages.` : "Shared on both sides once the request is accepted."}</p>}
        </section>
      </aside>
    </div>
  </div>;
}
