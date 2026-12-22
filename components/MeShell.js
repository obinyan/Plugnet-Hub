"use client";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { addPreviewBusiness } from "@/lib/hub";
import { leaving, useMe } from "@/components/useMe";
import { ACCOUNTS_URL, SAMPLE_MODE } from "@/lib/config";

const MeContext = createContext(null);
export const useMeArea = () => useContext(MeContext);

export default function MeShell({ children }) {
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  // Signed out (or just signed out from the side menu, which already moves to "/"): send to sign-in.
  useEffect(() => { if (!me.loading && !me.user && !leaving.now) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [me.loading, me.user, path, router]);

  if (me.loading || !me.user) return <p role="status">Loading your Hub…</p>;
  const b = me.business;
  return <MeContext.Provider value={me}>
    {!b && SAMPLE_MODE ? <AddBusiness /> : !b ? <div className="empty-state"><b>You don't have a business on PlugNet yet.</b>Hub profiles belong to a business, so your team can share one. Working alone? Register yourself as a one-person business.<p><a className="btn primary" href={`${ACCOUNTS_URL}/businesses`}>Register a business</a></p></div> : children}
  </MeContext.Provider>;
}

// Preview only: there's no PlugNet ID site behind the Hub yet, so the business is added here.
function AddBusiness() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await addPreviewBusiness(name); } catch (err) { setError(err.message); setBusy(false); }
  };
  return <div className="empty-state">
    <b>Add your business to get started.</b>
    Hub profiles belong to a business, so your team can share one. Working alone? Use your own name.
    <form onSubmit={add} className="add-biz">
      <label className="field"><span>Business name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn primary" type="submit" disabled={busy}>{busy ? "Adding…" : "Add business"}</button>
    </form>
  </div>;
}
