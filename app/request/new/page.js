import { Suspense } from "react";
import NewRequest from "./NewRequest";
export const metadata = { title: "Send a connect request", robots: { index: false } };
export default function Page() { return <Suspense fallback={<p role="status">Loading…</p>}><NewRequest /></Suspense>; }
