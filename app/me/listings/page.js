"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { useMeArea } from "@/components/MeShell";
import { ListingArt, Status } from "@/components/bits";
import { useUi } from "@/components/ui";
import { KINDS, priceText } from "@/lib/catalog";
import { deleteListing, myListings, setListingArchived } from "@/lib/hub";

export default function Listings() {
  const me = useMeArea(); const b = me.business;
  const { confirm, toast } = useUi();
  const [list, setList] = useState(null);
  const manager = ["owner", "admin"].includes(b.role);
  const load = () => myListings(b.id).then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, [b.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!b.hub) return <div className="empty-state"><b>Create your Hub profile first.</b><Link className="btn primary" href="/me/profile">Create profile</Link></div>;
  if (!list) return <p role="status">Loading…</p>;
  const archive = async (l, on) => { try { await setListingArchived(l.id, on); toast(on ? "Archived" : "Brought back"); load(); } catch (e) { toast(e.message); } };
  const remove = async (l) => { if (!(await confirm({ title: "Delete this listing?", message: `“${l.title}” will be removed for good. Requests that mention it keep their messages.`, confirmLabel: "Delete", danger: true }))) return; try { await deleteListing(l.id); toast("Deleted"); load(); } catch (e) { toast(e.message); } };
  return <div className="grid">
    <div className="section-head" style={{ marginBottom: 0 }}><div><h2 style={{ fontSize: 22 }}>Your listings</h2><p>{list.filter((l) => l.status === "live").length} live · {list.filter((l) => l.status === "pending").length} waiting for PlugNet</p></div>{manager && <Link className="btn primary" href="/me/listings/new"><Icon name="plus" size={16} />New listing</Link>}</div>
    {list.length === 0 ? <div className="empty-state"><b>No listings yet.</b>Add the services you offer, a product, or past work you're proud of.{manager && <><br /><Link className="btn primary" href="/me/listings/new">Add your first listing</Link></>}</div> :
      <ul className="list card glass">{list.map((l) => <li key={l.id}>
        <ListingArt listing={l} className="logo" />
        <div className="list-main"><b>{l.title}</b><small>{KINDS[l.kind]} · {l.kind === "portfolio" ? "Past work" : priceText(l)}{l.status === "rejected" && l.reviewNote ? ` · PlugNet: ${l.reviewNote}` : ""}</small></div>
        <div className="list-side"><Status value={l.status} />
          {l.status === "live" && <Link className="btn small" href={`/l/${l.id}`}>View</Link>}
          {manager && l.status !== "hidden" && <Link className="btn small" href={`/me/listings/${l.id}`}><Icon name="edit" size={13} />Edit</Link>}
          {manager && (l.status === "archived" ? <button type="button" className="btn small" onClick={() => archive(l, false)}>Bring back</button> : l.status !== "hidden" && <button type="button" className="btn small" onClick={() => archive(l, true)}>Archive</button>)}
          {manager && <button type="button" className="btn small danger" onClick={() => remove(l)} aria-label={`Delete ${l.title}`}><Icon name="trash" size={13} /></button>}
        </div>
      </li>)}</ul>}
    {list.some((l) => l.status === "hidden") && <p className="notice error">A hidden listing was reported several times and is waiting for PlugNet to look at it. You'll see it again here if it's cleared.</p>}
  </div>;
}
