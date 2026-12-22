"use client";
// Picks the page frame by address: the landing-style pages get the public header and footer,
// everything else sits inside the dashboard frame (AppShell).
import { usePathname } from "next/navigation";
import AppShell from "@/components/AppShell";
import Glow from "@/components/Glow";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

const PUBLIC = ["/", "/how-it-works", "/rules", "/login"];

export default function Frame({ children }) {
  const path = usePathname();
  if (PUBLIC.includes(path)) return <><Glow /><div className="page-layer site-layer"><SiteHeader /><main className="hub-main" id="main">{children}</main><SiteFooter /></div></>;
  return <AppShell>{children}</AppShell>;
}
