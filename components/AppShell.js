"use client";
// The dashboard frame (from the redesign): side menu, top bar with search and Plug AI,
// and on phones a top bar, bottom tabs and a floating Plug AI button.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Brand from "@/components/Brand";
import Icon from "@/components/Icon";
import PlugAIMark from "@/components/PlugAIMark";
import { Logo } from "@/components/bits";
import { useUi } from "@/components/ui";
import { SharedMe, leaving as leavingFlag, useMe } from "@/components/useMe";
import { ACCOUNTS_URL, SAMPLE_MODE } from "@/lib/config";
import { areasText, categoryShort } from "@/lib/catalog";
import { myRequests, signOut } from "@/lib/hub";

const BROWSE = [
  { href: "/discover", label: "Discover", icon: "compass" },
  { href: "/search", label: "Find services", icon: "search" },
  { href: "/gallery", label: "Gallery", icon: "grid" },
  { href: "/plug-ai", label: "Plug AI", ai: true, tag: "New" },
];
const MINE = [
  { href: "/me", label: "Overview", icon: "home", exact: true },
  { href: "/me/requests", label: "Requests", icon: "inbox", count: true },
  { href: "/me/saved", label: "Saved", icon: "heart" },
  { href: "/me/listings", label: "My listings", icon: "list" },
  { href: "/me/profile", label: "Hub profile", icon: "building" },
];
const TABS = [
  { href: "/discover", label: "Discover", icon: "compass" },
  { href: "/gallery", label: "Gallery", icon: "grid" },
  { href: "/search", label: "Search", icon: "search" },
  { href: "/me/requests", label: "Requests", icon: "inbox", count: true },
  { href: "/me", label: "Me", icon: "user", exact: true },
];

export default function AppShell({ children }) {
  const me = useMe();
  const path = usePathname();
  const router = useRouter();
  const { toast } = useUi();
  const [q, setQ] = useState("");
  const [waiting, setWaiting] = useState(0);
  const b = me.business;
  const profile = b?.hub || null;

  useEffect(() => {
    if (!b?.hub) { setWaiting(0); return; }
    myRequests(b.id).then((r) => setWaiting(r.received.filter((x) => x.status === "open").length)).catch(() => {});
  }, [b?.id, b?.hub, path]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = (n) => (n.exact ? path === n.href : path === n.href || path.startsWith(`${n.href}/`)) ? "page" : undefined;
  const search = (e) => { e.preventDefault(); router.push(`/search?q=${encodeURIComponent(q.trim())}`); };
  const leave = async () => { leavingFlag.now = true; router.replace("/"); await signOut(); toast("Signed out"); };
  const join = SAMPLE_MODE ? "/login" : `${ACCOUNTS_URL}/signup?next=${encodeURIComponent("https://hub.plugnetwebenterprise.com.ng/me")}`;
  const signInHref = `/login?next=${encodeURIComponent(path)}`;
  const count = (n) => n.count && waiting > 0 ? <span className="nav-count" aria-label={`${waiting} waiting`}>{waiting}</span> : null;

  const who = me.loading ? <div className="who who-loading" aria-hidden="true" />
    : !me.user ? <div className="who">
        <b>Join the Hub</b>
        <span>Free with your PlugNet ID. Send requests, save providers and list your business.</span>
        <div className="who-actions"><Link className="btn small primary" href={signInHref}>Sign in</Link><a className="btn small" href={join}>Join free</a></div>
      </div>
    : <div className="who">
        {profile ? <Logo profile={profile} /> : <span className="who-initial" aria-hidden="true">{(me.user.firstName || me.user.email || "?").slice(0, 1).toUpperCase()}</span>}
        <b>{b?.name || `${me.user.firstName || ""} ${me.user.lastName || ""}`.trim() || me.user.email}</b>
        <span>{profile ? `${categoryShort(profile.category)} · ${areasText(profile.areas)}` : b ? "No Hub profile yet" : "No business yet"}</span>
        {profile?.verifiedAt && <span className="who-ok"><Icon name="shield" size={14} />Verified business</span>}
        {b && !b.hub && <Link className="btn small primary" href="/me/profile">Create your Hub profile</Link>}
        {me.businesses.length > 1 && <label className="who-switch"><span className="sr-only">Business</span><select value={b?.id || ""} onChange={(e) => me.setBusiness(e.target.value)}>{me.businesses.map((x) => <option key={x.id} value={x.id}>{x.name}{x.hub ? "" : " (no Hub profile)"}</option>)}</select></label>}
      </div>;

  return <SharedMe.Provider value={me}><div className="app-wrap">
    <div className="app-frame">
      <aside className="app-side" aria-label="Hub menu">
        <div className="app-brand"><Brand /></div>
        {who}
        <nav className="app-nav" aria-label="Browse">
          {BROWSE.map((n) => <Link key={n.href} href={n.href} aria-current={current(n)}>
            {n.ai ? <PlugAIMark size={19} color={current(n) ? "#14123D" : "#B9ABFF"} accent={current(n) ? "#4A2EE0" : "#FFFFFF"} /> : <Icon name={n.icon} size={18} />}{n.label}{n.tag && <span className="nav-tag">{n.tag}</span>}
          </Link>)}
        </nav>
        {me.user && <nav className="app-nav" aria-label="My Hub">
          <span className="app-nav-label">My Hub</span>
          {MINE.map((n) => <Link key={n.href} href={n.href} aria-current={current(n)}><Icon name={n.icon} size={18} />{n.label}{count(n)}</Link>)}
          {me.user.staff && <Link href="/staff" aria-current={current({ href: "/staff" })}><Icon name="shield" size={18} />Staff</Link>}
        </nav>}
        <div className="app-side-foot">
          {b?.hub && <div className="side-cta"><b>List a service</b><span>Add what you sell so buyers find you. Up to 50 listings.</span><Link className="btn small primary" href="/me/listings/new"><Icon name="plus" size={15} />New listing</Link></div>}
          {me.user && <button type="button" className="side-out" onClick={leave}><Icon name="out" size={17} />Sign out</button>}
        </div>
      </aside>

      <div className="app-main">
        <header className="app-top">
          <div className="app-top-brand"><Brand /></div>
          <form className="app-search" role="search" onSubmit={search}>
            <Icon name="search" size={17} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services, people, areas" aria-label="Search the Hub" />
          </form>
          <Link className="app-ai" href="/plug-ai" aria-current={current({ href: "/plug-ai" })}><PlugAIMark size={18} /><span>Plug AI</span></Link>
          {me.user ? <Link className="app-bell" href="/me/requests" aria-label={waiting ? `Requests, ${waiting} waiting` : "Requests"}><Icon name="bell" size={19} />{waiting > 0 && <i aria-hidden="true" />}</Link>
            : !me.loading && <Link className="btn small primary app-signin" href={signInHref}>Sign in</Link>}
        </header>
        <main className="app-content" id="main">{children}</main>
      </div>
    </div>

    <nav className="app-tabs" aria-label="Hub">
      {TABS.map((n) => <Link key={n.href} href={n.href} aria-current={current(n)}><span className="tab-icon"><Icon name={n.icon} size={21} />{count(n)}</span>{n.label}</Link>)}
    </nav>
    {path !== "/plug-ai" && <Link className="ai-fab" href="/plug-ai" aria-label="Ask Plug AI"><PlugAIMark size={26} color="#070927" accent="#070927" accentOpacity={0.55} /></Link>}
  </div></SharedMe.Provider>;
}
