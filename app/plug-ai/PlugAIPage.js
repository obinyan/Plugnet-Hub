"use client";
// Plug AI (coming soon). Questions get the same honest "not open yet" reply as the website,
// Flowbase and PulseNet. When Plug AI goes live, answer() is the only place that needs to change.
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import PlugAIMark from "@/components/PlugAIMark";

const TRIES = ["Find a rider for daily drops from Lekki to Ikeja", "Who can set up Paystack and POS for my shop?", "Compare two web designers for a ₦300k store", "Write a better description for my listing"];
const NOT_OPEN = "Thanks for asking! Plug AI isn't open yet, so I can't answer this one. It will be soon.";
const PRODUCTS = [["FB", "#1e1b4b", "#6366f1", "Flowbase", "Clients, leads and follow-ups"], ["PN", "#164e63", "#06b6d4", "PulseNet", "Hotspot sales and vouchers"], ["AS", "#064e3b", "#10b981", "A-set", "Classes, results and fees"]];
async function answer() { return NOT_OPEN; }
const Av = () => <span className="ai-av"><PlugAIMark size={19} color="#070927" accent="#070927" accentOpacity={0.55} /></span>;

export default function PlugAIPage() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([{ from: "ai", text: "Hi, I'm Plug AI. Soon you'll be able to tell me what your business needs in plain words, and I'll find the right people on the Hub and write the request for you." }]);
  const end = useRef(null);
  useEffect(() => { if (msgs.length > 1) end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  const ask = async (q) => {
    const question = q.trim(); if (!question || busy) return;
    setText(""); setMsgs((m) => [...m, { from: "me", text: question }]); setBusy(true);
    await new Promise((r) => setTimeout(r, 700));
    const reply = await answer(question);
    setMsgs((m) => [...m, { from: "ai", text: reply }]); setBusy(false);
  };

  return <div className="with-aside">
    <div className="ai-page">
      <div className="page-head"><div><h1 style={{ display: "flex", alignItems: "center", gap: 12 }}>Plug AI <span className="ai-soon">Coming soon</span></h1><p>Ask in your own words. Plug AI will search the Hub for you.</p></div></div>
      <div className="ai-thread" aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`ai-msg ${m.from === "me" ? "me" : ""}`}>{m.from !== "me" && <Av />}<p>{m.text}</p></div>)}
        {busy && <div className="ai-msg"><Av /><p className="ai-typing" aria-label="Plug AI is typing"><i /><i /><i /></p></div>}
        {msgs.length === 1 && <div className="ai-tries"><span className="sr-only">Try asking</span>{TRIES.map((t) => <button key={t} type="button" onClick={() => ask(t)}>{t}</button>)}</div>}
        <span ref={end} />
      </div>
      <form className="ai-form" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <PlugAIMark size={20} />
        <label htmlFor="ai-q" className="sr-only">Ask Plug AI</label>
        <input id="ai-q" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Plug AI anything about the Hub…" autoComplete="off" />
        <button type="submit" disabled={!text.trim() || busy}><Icon name="send" size={16} />Ask</button>
      </form>
    </div>
    <aside aria-label="About Plug AI">
      <div className="aside-title"><h2>One Plug AI, all your products</h2></div>
      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: "var(--dim)" }}>Sign in with your PlugNet ID and Plug AI will answer across everything you use.</p>
      <div className="prods">{PRODUCTS.map(([i, a1, a2, n, d]) => <div key={n}><i style={{ "--a1": a1, "--a2": a2 }}>{i}</i><span><b>{n}</b><small>{d}</small></span></div>)}</div>
      <a className="btn small" href="https://plugnetwebenterprise.com.ng/products.html#plug-ai">Learn more about Plug AI</a>
    </aside>
  </div>;
}
