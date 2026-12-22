"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Brand from "@/components/Brand";
import Icon from "@/components/Icon";
import PlugAIMark from "@/components/PlugAIMark";
import { ACCOUNTS_URL, SAMPLE_MODE } from "@/lib/config";
import { currentUser, onAuthChange } from "@/lib/hub";

const NAV = [
  { href: "/discover", label: "Discover" },
  { href: "/gallery", label: "Gallery" },
  { href: "/search", label: "Categories" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/rules", label: "Hub rules" },
  { href: "/plug-ai", label: "Plug AI", ai: true },
];

export default function SiteHeader() {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => { const load = () => currentUser().then(setUser).catch(() => setUser(null)); load(); return onAuthChange(load); }, []);
  useEffect(() => setOpen(false), [path]);
  const current = (href) => (path === href || path.startsWith(`${href}/`)) ? "page" : undefined;
  const go = (e) => { e.preventDefault(); router.push(`/search?q=${encodeURIComponent(q.trim())}`); };
  const join = SAMPLE_MODE ? "/login" : `${ACCOUNTS_URL}/signup?next=${encodeURIComponent("https://hub.plugnetwebenterprise.com.ng/me")}`;

  return <header className="hub-top">
    <div className="hub-top-inner glass" style={{ position: "relative" }}>
      <Brand />
      <nav className="hub-nav" aria-label="Main">{NAV.map((n) => <Link key={n.href} href={n.href} aria-current={current(n.href)} className={n.ai ? "nav-ai" : undefined}>{n.ai && <PlugAIMark size={15} />}{n.label}</Link>)}</nav>
      <div className="hub-top-actions">
        {user ? <>
          <Link className="btn small primary" href="/discover"><Icon name="compass" size={15} />Open the Hub</Link>
        </> : <>
          <Link className="btn small hide-sm" href={`/login?next=${encodeURIComponent(path === "/login" ? "/me" : path)}`}>Sign in</Link>
          <a className="btn small primary" href={join}>Join free</a>
        </>}
        <button type="button" className="hub-menu-btn" aria-expanded={open} aria-controls="hub-mobile" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"}><Icon name={open ? "x" : "menu"} size={20} /></button>
      </div>
      <div id="hub-mobile" className={`hub-mobile ${open ? "open" : ""}`}>
        <form role="search" onSubmit={go}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the Hub" aria-label="Search the Hub" /></form>
        {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={current(n.href)}>{n.label}</Link>)}
        {user ? <Link href="/me">My Hub</Link> : <Link href="/login">Sign in</Link>}
      </div>
    </div>
  </header>;
}
