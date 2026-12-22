"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, CONFIGURED } from "@/lib/config";

let client = null;
export function getClient() {
  if (!CONFIGURED) return null;
  return (client ||= createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
}
