"use client";
import { use, useEffect, useState } from "react";
import ListingForm from "@/components/ListingForm";
import { useMeArea } from "@/components/MeShell";
import { getSettings, myListings } from "@/lib/hub";
export default function EditListing({ params }) {
  const { id } = use(params);
  const me = useMeArea(); const [d, setD] = useState(null);
  useEffect(() => { Promise.all([myListings(me.business.id), getSettings()]).then(([list, s]) => setD({ listing: list.find((l) => l.id === id) || null, s })).catch(() => setD({ listing: null })); }, [id, me.business.id]);
  if (!d) return <p role="status">Loading…</p>;
  if (!d.listing) return <div className="empty-state"><b>That listing isn't in {me.business.name}.</b>Switch business above, or go back to your listings.</div>;
  return <ListingForm business={me.business} listing={d.listing} reviewOn={d.s.reviewListings} />;
}
