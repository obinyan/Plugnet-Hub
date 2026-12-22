import Link from "next/link";
import { SUPPORT_EMAIL, WEBSITE_URL } from "@/lib/config";
export default function SiteFooter() {
  return <footer className="hub-foot">
    <span>© PlugNet Web Enterprise, Lagos</span>
    <Link href="/rules">Hub rules</Link>
    <a href={`${WEBSITE_URL}/privacy.html`}>Privacy</a>
    <a href={`${WEBSITE_URL}/terms.html`}>Terms</a>
    <a href={`mailto:${SUPPORT_EMAIL}`}>Help</a>
    <a href={WEBSITE_URL}>PlugNet website</a>
  </footer>;
}
