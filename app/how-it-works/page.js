import Link from "next/link";
export const metadata = { title: "How it works" };
export default function Page() {
  return <div className="rules">
    <span className="kicker">How the Hub works</span>
    <h1 style={{ fontSize: "clamp(30px,4vw,46px)", margin: "10px 0 14px", letterSpacing: "-.02em" }}>One place to find help, and to be found.</h1>
    <p>The Hub connects Lagos businesses that need something done with the businesses that do it: delivery, payments, photography, websites, accounting, printing, installation and more. It's free while it grows.</p>
    <h2>If you need help</h2>
    <ol className="how" style={{ padding: 0 }}>
      <li className="glass"><b>Search</b><span>By service and area. Verified businesses and the best-reviewed come first.</span></li>
      <li className="glass"><b>Send a connect request</b><span>Say what you need, your budget and when. Up to 5 open requests at a time.</span></li>
      <li className="glass"><b>Get an answer in 3 days</b><span>If they accept, you both see each other's phone, WhatsApp and email, and can message in the Hub.</span></li>
      <li className="glass"><b>Mark it done and review</b><span>You agree the work and pay each other directly for now. Reviews come only from finished jobs.</span></li>
    </ol>
    <h2>If you offer a service</h2>
    <ol className="how" style={{ padding: 0 }}>
      <li className="glass"><b>Sign in with PlugNet</b><span>Use your PlugNet account. Your Hub profile belongs to your business, so your team can share it.</span></li>
      <li className="glass"><b>Check your phone</b><span>A one-time code (or a quick call from PlugNet). You need this to send or accept requests.</span></li>
      <li className="glass"><b>List your services</b><span>Title, price, area and photos. PlugNet checks each listing before it goes live in the first months.</span></li>
      <li className="glass"><b>Get Verified</b><span>Send your CAC number, or use a PlugNet product for 3 months, to get the Verified badge and appear first.</span></li>
    </ol>
    <h2>What it costs</h2>
    <p>Nothing for now. Later, businesses will be able to pay to feature a listing at the top of its category, and once payments run through the Hub, PlugNet will take 10% from the provider on jobs paid that way. Deals you agree and pay directly stay free.</p>
    <p style={{ marginTop: 24 }}><Link className="btn primary" href="/search">Find services</Link> <Link className="btn" href="/me">List your business</Link></p>
  </div>;
}
