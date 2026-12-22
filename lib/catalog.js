// Categories, areas and price units the Hub offers. These must match the checks in
// supabase/migrations/0002_hub.sql (private.hub_category_ok and private.hub_areas_ok).
export const CATEGORIES = [
  { id: "delivery", name: "Delivery and logistics", short: "Delivery", icon: "truck", blurb: "Riders, vans and same-day drops" },
  { id: "payments", name: "Payments setup", short: "Payments", icon: "card", blurb: "Paystack, POS and transfers" },
  { id: "photography", name: "Photography and video", short: "Photography", icon: "camera", blurb: "Product shoots and content" },
  { id: "web-design", name: "Websites and design", short: "Web and design", icon: "globe", blurb: "Stores, sites and branding" },
  { id: "marketing", name: "Marketing and ads", short: "Marketing", icon: "megaphone", blurb: "Social, ads and email" },
  { id: "accounting", name: "Accounting and tax", short: "Accounting", icon: "calc", blurb: "Bookkeeping, tax and CAC filings" },
  { id: "printing", name: "Printing and packaging", short: "Printing", icon: "box", blurb: "Labels, boxes and flyers" },
  { id: "installation", name: "Installation and repairs", short: "Installation", icon: "tool", blurb: "Wi-Fi, CCTV, solar and power" },
  { id: "training", name: "Training", short: "Training", icon: "book", blurb: "Staff training and classes" },
  { id: "themes-plugins", name: "Themes and plugins", short: "Themes and plugins", icon: "layers", blurb: "Ready-made designs and add-ons" },
  { id: "software", name: "Software and apps", short: "Software", icon: "code", blurb: "Tools that run the business" },
  { id: "other", name: "Other services", short: "Other", icon: "dots", blurb: "Everything else a business needs" },
];

export const AREAS = [
  { id: "lagos-all", name: "All of Lagos" },
  { id: "ikeja", name: "Ikeja" }, { id: "lekki", name: "Lekki" }, { id: "victoria-island", name: "Victoria Island" },
  { id: "ikoyi", name: "Ikoyi" }, { id: "yaba", name: "Yaba" }, { id: "surulere", name: "Surulere" },
  { id: "ajah", name: "Ajah" }, { id: "festac", name: "Festac" }, { id: "ikorodu", name: "Ikorodu" },
  { id: "maryland", name: "Maryland" }, { id: "gbagada", name: "Gbagada" }, { id: "apapa", name: "Apapa" },
  { id: "oshodi", name: "Oshodi" }, { id: "nationwide", name: "Nationwide" }, { id: "online", name: "Online" },
];

export const UNITS = { job: "per job", hour: "an hour", day: "a day", month: "a month", item: "each", delivery: "per delivery" };
export const KINDS = { service: "Service", digital: "Digital product", portfolio: "Past work" };

export const REPORT_REASONS = [
  { id: "scam", name: "Scam or asking for money up front" },
  { id: "fake", name: "Fake business or listing" },
  { id: "abuse", name: "Rude or abusive" },
  { id: "not-allowed", name: "Something not allowed in the Hub" },
  { id: "copied-work", name: "Copied someone else's work" },
  { id: "other", name: "Something else" },
];

export const categoryName = (id) => CATEGORIES.find((c) => c.id === id)?.name || "Other services";
export const categoryShort = (id) => CATEGORIES.find((c) => c.id === id)?.short || "Other";
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name || id;
export const areasText = (ids = []) => (ids.includes("lagos-all") ? "All of Lagos" : ids.map(areaName).join(", "));

export function money(n) {
  if (n === null || n === undefined || n === "") return "Price on request";
  return `₦${Number(n).toLocaleString("en-NG")}`;
}
export function priceText(l) {
  if (l.priceFrom === null || l.priceFrom === undefined) return "Price on request";
  return `From ${money(l.priceFrom)}${l.priceUnit ? ` ${UNITS[l.priceUnit]}` : ""}`;
}
export function slugify(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "business";
}
