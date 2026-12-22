import "./globals.css";
import "./hub.css";
import "./shell.css";
import Frame from "@/components/Frame";
import SampleStrip from "@/components/SampleStrip";
import { UiProvider } from "@/components/ui";

export const metadata = {
  title: { default: "The Hub · find the services your business needs", template: "%s · The Hub" },
  description: "Find delivery, payments, photography, web design, accounting and more from checked Lagos businesses. Free to join with your PlugNet ID.",
  icons: { icon: [{ url: "/plugnet-icon.svg", type: "image/svg+xml" }, { url: "/plugnet-icon.png", type: "image/png" }], apple: "/plugnet-icon-180.png" },
};
export const viewport = { themeColor: "#070927", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }) {
  return <html lang="en">
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
    </head>
    <body><SampleStrip /><UiProvider><Frame>{children}</Frame></UiProvider></body>
  </html>;
}
