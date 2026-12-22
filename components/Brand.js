import Link from "next/link";
// The header logo: Plugnet. then Hub. This is the only place the two names sit together; everywhere else it is just "the Hub".
export default function Brand({ href = "/" }) {
  return <Link className="brand hub-brand" href={href} aria-label="Plugnet Hub home"><img src="/plugnet-wordmark.svg" alt="" width="101" height="28" /><span className="brand-sub">Hub</span></Link>;
}
