import { Suspense } from "react";
import SearchPage from "./SearchPage";
export const metadata = { title: "Find services" };
export default function Page() { return <Suspense fallback={<p role="status">Loading…</p>}><SearchPage /></Suspense>; }
