"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import ListingForm from "@/components/ListingForm";
import { useMeArea } from "@/components/MeShell";
import { getSettings } from "@/lib/hub";
export default function NewListing() {
  const me = useMeArea(); const [s, setS] = useState(null);
  useEffect(() => { getSettings().then(setS).catch(() => setS({ reviewListings: true })); }, []);
  if (!me.business.hub) return <div className="empty-state"><b>Create your Hub profile first.</b><Link className="btn primary" href="/me/profile">Create profile</Link></div>;
  if (!["owner", "admin"].includes(me.business.role)) return <p className="notice info">Only owners and admins can add listings.</p>;
  return s ? <ListingForm business={me.business} reviewOn={s.reviewListings} /> : <p role="status">Loading…</p>;
}
