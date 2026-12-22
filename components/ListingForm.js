"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/Icon";
import { Notice, useUi } from "@/components/ui";
import { AREAS, CATEGORIES, KINDS, UNITS } from "@/lib/catalog";
import { saveListing } from "@/lib/hub";

/** New or existing listing. Photos: kept ones are strings, new ones are File objects until saved. */
export default function ListingForm({ business, listing, reviewOn }) {
  const router = useRouter();
  const { toast } = useUi();
  const [f, setF] = useState(() => ({
    kind: listing?.kind || "service", title: listing?.title || "", category: listing?.category || business.hub?.category || "delivery",
    areas: listing?.areas || business.hub?.areas || ["lagos-all"], priceFrom: listing?.priceFrom ?? "", priceUnit: listing?.priceUnit || "job",
    description: listing?.description || "", link: listing?.link || "", photos: listing?.photos || [],
  }));
  const [previews, setPreviews] = useState(() => (listing?.photos || []).map((src) => ({ src, item: src })));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggleArea = (id) => setF((x) => ({ ...x, areas: x.areas.includes(id) ? x.areas.filter((a) => a !== id) : [...x.areas, id] }));
  const addPhotos = (files) => {
    const room = 6 - previews.length; const picked = [...files].slice(0, room);
    setPreviews((p) => [...p, ...picked.map((file) => ({ src: URL.createObjectURL(file), item: file }))]);
  };
  const removePhoto = (i) => setPreviews((p) => p.filter((_, n) => n !== i));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const saved = await saveListing(business.id, { ...f, priceFrom: f.kind === "portfolio" || f.priceFrom === "" ? null : f.priceFrom, priceUnit: f.kind === "portfolio" || f.priceFrom === "" ? null : f.priceUnit, photos: previews.map((p) => p.item) }, listing?.id);
      toast(saved.status === "pending" ? "Saved. PlugNet will check it before it goes live." : "Saved");
      router.push("/me/listings");
    } catch (err) { setError(err.message); setBusy(false); }
  };
  const changingLive = listing && ["live", "rejected"].includes(listing.status) && reviewOn;

  return <form className="card glass" onSubmit={submit} style={{ maxWidth: 820 }}>
    <h2>{listing ? "Edit listing" : "New listing"}</h2>
    <p className="sub">{reviewOn ? "PlugNet checks new listings before they go live, usually within one working day." : "Listings go live straight away."}{changingLive ? " Changing the title, description, price, link or photos sends it back for a quick check." : ""}</p>
    {listing?.status === "rejected" && listing.reviewNote && <p className="notice error">PlugNet asked for changes: {listing.reviewNote}</p>}
    <Notice kind="error">{error}</Notice>
    <fieldset className="field" style={{ border: 0, padding: 0 }}><span style={{ color: "var(--soft)", fontSize: 13, fontWeight: 600 }}>What is it?</span>
      <div className="seg" role="radiogroup" aria-label="Listing type" style={{ alignSelf: "flex-start" }}>{Object.entries(KINDS).map(([k, v]) => <button key={k} type="button" role="radio" aria-checked={f.kind === k} aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{v}</button>)}</div>
    </fieldset>
    <label className="field"><span>Title</span><input value={f.title} onChange={set("title")} maxLength={100} minLength={4} required placeholder={f.kind === "portfolio" ? "e.g. Product shoot for a Lekki fashion brand" : "e.g. Same-day delivery across Lagos"} /></label>
    <label className="field"><span>Category</span><select value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {f.kind !== "portfolio" && <div className="field-row">
      <label className="field"><span>Starting price (₦)</span><input type="number" min="0" max="100000000" step="50" inputMode="numeric" value={f.priceFrom} onChange={set("priceFrom")} placeholder="Leave empty for “price on request”" /></label>
      <label className="field"><span>Price is</span><select value={f.priceUnit} onChange={set("priceUnit")} disabled={f.priceFrom === ""}>{Object.entries(UNITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    </div>}
    <label className="field"><span>Description</span><textarea value={f.description} onChange={set("description")} maxLength={4000} placeholder="What's included, how long it takes, what you need from the customer." /><small>No phone numbers or emails here: they're shared when you accept a request.</small></label>
    <fieldset className="field" style={{ border: 0, padding: 0 }}><span style={{ color: "var(--soft)", fontSize: 13, fontWeight: 600 }}>Areas</span>
      <div className="chips">{AREAS.map((a) => <label key={a.id}><input type="checkbox" checked={f.areas.includes(a.id)} onChange={() => toggleArea(a.id)} />{a.name}</label>)}</div>
    </fieldset>
    {f.kind !== "service" && <label className="field"><span>Link (optional)</span><input value={f.link} onChange={set("link")} placeholder="https:// (a live demo, a download page or the finished work)" maxLength={300} /></label>}
    <div className="field"><span>Photos (up to 6)</span>
      <div className="photo-edit">
        {previews.map((p, i) => <figure key={p.src}><img src={p.src} alt={`Photo ${i + 1}`} /><button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}><Icon name="x" size={14} /></button></figure>)}
        {previews.length < 6 && <label className="photo-add"><input type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} /><span><Icon name="camera" size={20} /><br />Add photos</span></label>}
      </div>
      <small>Use your own photos, or ones you have the right to use. The first photo is the cover.</small>
    </div>
    <div className="card-actions"><button className="btn primary" type="submit" disabled={busy}>{busy ? "Saving…" : listing ? "Save changes" : reviewOn ? "Send for review" : "Publish"}</button><button type="button" className="btn" onClick={() => router.push("/me/listings")}>Cancel</button></div>
  </form>;
}
