// Where the Hub gets its settings. Only public values live here. Never put a service_role / secret key
// in a NEXT_PUBLIC_ variable.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY);

// Sample mode: with no Supabase settings, local `next dev` runs on made-up data kept in this browser.
// It never runs in a production build unless NEXT_PUBLIC_PLUGNET_SAMPLE=1 is set on purpose.
export const SAMPLE_MODE = !CONFIGURED && (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_PLUGNET_SAMPLE === "1");

export const SITE_NAME = "The Hub";
export const SUPPORT_EMAIL = "plugnetwebenterprise@gmail.com";
export const WEBSITE_URL = "https://plugnetwebenterprise.com.ng";
export const ACCOUNTS_URL = process.env.NEXT_PUBLIC_ACCOUNTS_URL || "https://accounts.plugnetwebenterprise.com.ng";

/** Only allow going back to a page on this site after signing in (no open redirects). */
export function safeNext(value, fallback = "/me") {
  const next = String(value || "");
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
