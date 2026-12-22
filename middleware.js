import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { CONFIGURED, SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";

// Pages that need someone signed in. Browsing, search, profiles and listings stay public.
const PRIVATE = ["/me", "/staff", "/request"];

export async function middleware(request) {
  if (!CONFIGURED) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if (!data?.user && PRIVATE.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|api|favicon.ico|hub/|.*\\.(?:png|jpg|svg|webp)$).*)"] };
