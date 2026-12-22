export const metadata = { title: "Hub rules" };
export default function Page() {
  return <div className="rules">
    <span className="kicker">Hub rules</span>
    <h1 style={{ fontSize: "clamp(30px,4vw,46px)", margin: "10px 0 14px", letterSpacing: "-.02em" }}>Keep it real, keep it fair.</h1>
    <p>The Hub only works if people can trust the businesses in it. These rules apply to everyone. Breaking them can get a listing hidden or a business removed.</p>
    <h2>What can be listed</h2>
    <ul><li>Services a business does for other businesses: delivery, payments setup, photography, design, websites, accounting, printing, installation, training and similar.</li><li>Digital products: themes, templates, plugins and small apps.</li><li>Past work, with the client's permission.</li></ul>
    <h2>Not allowed</h2>
    <ul><li>Anything illegal, adult content, weapons, gambling, money-doubling or investment schemes, loans, and crypto investment offers.</li><li>Physical goods for sale (the Hub is for services and tools, not a general shop).</li><li>Copies of other people's work, or photos you don't have the right to use.</li></ul>
    <h2>Never in the Hub</h2>
    <ul><li>Asking for payment to a personal account before work starts.</li><li>“Registration fees” or “processing fees” to get a job.</li><li>Moving a customer off the Hub to avoid reviews.</li><li>Fake reviews, or reviews in return for discounts.</li></ul>
    <h2>Contact details</h2>
    <p>Phone numbers, WhatsApp and email stay hidden until a provider accepts a connect request. Don't post them in listing titles, descriptions or photos.</p>
    <h2>Reviews</h2>
    <p>Only the two businesses in a finished job can review it, once each. The reviewed business can reply once, in public. PlugNet removes reviews only for abuse or proven falsehoods, never because they're bad.</p>
    <h2>Reports</h2>
    <p>Every profile, listing, review and message can be reported. Three reports in a week hide a listing until PlugNet has looked at it. PlugNet reads every report.</p>
    <h2>Money</h2>
    <p>For now, the two businesses agree the work and pay each other directly. PlugNet doesn't hold or move that money, so check the work and agree terms in writing before you pay. If something goes wrong, report it and PlugNet will look at it.</p>
  </div>;
}
