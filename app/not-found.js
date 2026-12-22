import Link from "next/link";
export default function NotFound() { return <div className="empty-state"><b>That page isn't here.</b>It may have moved. <p><Link className="btn" href="/">Back to the Hub</Link></p></div>; }
