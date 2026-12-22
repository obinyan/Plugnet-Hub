import { NextResponse } from "next/server";
import { CONFIGURED, safeNext } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";

// Email confirmation, password-reset and Google links all land here with a one-time code.
export async function GET(request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"), "/me");
  const code = url.searchParams.get("code");
  if (!CONFIGURED || !code) return NextResponse.redirect(new URL(`/login?error=link`, url.origin));
  const supabase = await getServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(`/login?error=link`, url.origin));
  return NextResponse.redirect(new URL(next, url.origin));
}
