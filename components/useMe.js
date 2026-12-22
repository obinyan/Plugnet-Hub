"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { currentUser, myBusinesses, onAuthChange } from "@/lib/hub";

const PICK = "plugnet-hub-business";

// Inside the dashboard frame one copy is shared (AppShell provides it), so the side menu and the page
// always agree on who is signed in and which business is picked.
export const SharedMe = createContext(null);
// Set while signing out, so pages don't jump to the sign-in page on the way home.
export const leaving = { now: false };

function useOwnMe(enabled) {
  const [state, setState] = useState({ user: null, businesses: [], loading: true });
  const [picked, setPicked] = useState(null);
  const reload = useCallback(async () => {
    try {
      const user = await currentUser();
      const businesses = user ? await myBusinesses() : [];
      if (user) leaving.now = false;
      setState({ user, businesses, loading: false });
    } catch { setState({ user: null, businesses: [], loading: false }); }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    try { setPicked(localStorage.getItem(PICK)); } catch {}
    reload(); return onAuthChange(reload);
  }, [reload, enabled]);
  const business = state.businesses.find((b) => b.id === picked) || state.businesses.find((b) => b.hub) || state.businesses[0] || null;
  const setBusiness = (id) => { setPicked(id); try { localStorage.setItem(PICK, id); } catch {} };
  return { ...state, business, setBusiness, reload };
}

/** The signed-in person and their businesses: { user, businesses, business, setBusiness, loading, reload }. */
export function useMe() {
  const shared = useContext(SharedMe);
  const own = useOwnMe(!shared);
  return shared || own;
}
