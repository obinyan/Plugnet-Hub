import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { CONFIGURED, SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";

// Sends a 6-digit phone-check code by SMS (Termii). Runs on the server only: it uses the
// service role key, which must never be in a NEXT_PUBLIC_ variable or the browser.
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const TERMII_KEY = process.env.TERMII_API_KEY || "";
const SENDER = process.env.TERMII_SENDER_ID || "PlugNet";
const NOT_READY = "Texted codes aren't switched on yet. PlugNet will call this number within one working day to check it.";

export async function POST(request) {
  if (!CONFIGURED || !SERVICE_KEY || !TERMII_KEY) return NextResponse.json({ error: NOT_READY, fallback: "call" }, { status: 503 });
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { businessId, phone } = await request.json().catch(() => ({}));
  const clean = String(phone || "").replace(/[^\d+]/g, "");
  if (!token || !businessId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!/^\+?\d{10,15}$/.test(clean)) return NextResponse.json({ error: "Enter the number with its country code, like +234 801 234 5678." }, { status: 400 });

  // Who is asking, and may they act for this business?
  const asUser = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: who } = await asUser.auth.getUser(token);
  if (!who?.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const { data: member } = await admin.from("business_members").select("role").eq("business_id", businessId).eq("user_id", who.user.id).maybeSingle();
  if (!member || !["owner", "admin"].includes(member.role)) return NextResponse.json({ error: "Only owners and admins can check the phone number." }, { status: 403 });

  // One code a minute per business.
  const { data: last } = await admin.from("hub_phone_codes").select("sent_at").eq("business_id", businessId).maybeSingle();
  if (last && Date.now() - new Date(last.sent_at).getTime() < 60000) return NextResponse.json({ error: "A code was just sent. Wait a minute before asking for another." }, { status: 429 });

  const code = String(Math.floor(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)));
  const to = clean.startsWith("+") ? clean.slice(1) : clean.startsWith("0") ? `234${clean.slice(1)}` : clean;
  const sms = await fetch("https://api.ng.termii.com/api/sms/send", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: TERMII_KEY, to, from: SENDER, sms: `Your Hub code is ${code}. It expires in 15 minutes.`, type: "plain", channel: "generic" }),
  }).catch(() => null);
  if (!sms || !sms.ok) return NextResponse.json({ error: "The text couldn't be sent. Check the number and try again." }, { status: 502 });

  const { error } = await admin.rpc("hub_store_phone_code", { business: businessId, phone_number: `+${to}`, code });
  if (error) return NextResponse.json({ error: "The code couldn't be saved. Try again." }, { status: 500 });
  return NextResponse.json({ sent: true });
}
