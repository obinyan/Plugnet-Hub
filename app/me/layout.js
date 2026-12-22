import MeShell from "@/components/MeShell";
export const metadata = { title: "My Hub", robots: { index: false } };
export default function Layout({ children }) { return <MeShell>{children}</MeShell>; }
