import { z } from "zod";

export type Field = { name: string; label: string; type: "text" | "textarea" | "number" | "bool" | "lines" | "links" | "select" | "image"; options?: string[]; help?: string };
export type Section = { title: string; help?: string; fields: Field[]; schema: z.ZodTypeAny };

const url = z.string().trim().refine((v) => v === "" || /^(\/(?!\/)|https:\/\/|mailto:)/.test(v), "Use a relative path, mailto: or https:// URL");
const links = z.array(z.object({ label: z.string().trim().min(1).max(40), href: url.refine((v) => v !== "", "Link required") })).max(12);
const tz = z.string().refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }, "Unknown timezone (e.g. Africa/Lagos)");

export const SECTIONS: Record<string, Section> = {
  company: { title: "Company & contact", help: "Used across the whole site: header, footer, contact page, legal pages.",
    fields: [
      { name: "name", label: "Company name", type: "text" }, { name: "owner", label: "Founder / owner", type: "text" },
      { name: "email", label: "Contact email", type: "text" }, { name: "phone", label: "Contact phone", type: "text" },
      { name: "logo_url", label: "Logo", type: "image" }, { name: "favicon_url", label: "Favicon", type: "image" }],
    schema: z.object({ name: z.string().trim().min(1).max(80), owner: z.string().trim().max(120), email: z.string().trim().email(), phone: z.string().trim().max(40),
      logo_url: url.nullable().optional(), favicon_url: url.nullable().optional() }) },
  hero: { title: "Homepage", fields: [
      { name: "headline", label: "Headline", type: "text" }, { name: "description", label: "Description", type: "textarea" },
      { name: "primary_cta", label: "Primary button label", type: "text" }, { name: "secondary_cta", label: "Secondary button label", type: "text" },
      { name: "layout", label: "Hero layout", type: "select", options: ["left", "center"] }],
    schema: z.object({ headline: z.string().trim().min(1).max(120), description: z.string().trim().max(400), primary_cta: z.string().trim().min(1).max(40), secondary_cta: z.string().trim().min(1).max(40), layout: z.enum(["left", "center"]) }) },
  pricing: { title: "Pricing & plans", help: "Prices shown on the site. Bank transfer amount is set under Payment account. Business plan shows your label (for example \"Contact us\") instead of a number.", fields: [
      { name: "symbol", label: "Currency symbol", type: "text" }, { name: "lifetime_price", label: "Lifetime price", type: "number" },
      { name: "features", label: "Premium features (one per line)", type: "lines" },
      { name: "business_price_label", label: "Business plan price text", type: "text" },
      { name: "business_features", label: "Business features (one per line)", type: "lines" },
      { name: "business_cta_label", label: "Business button label", type: "text" }],
    schema: z.object({ symbol: z.string().trim().min(1).max(4), lifetime_price: z.number().positive().max(10_000_000),
      features: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
      business_price_label: z.string().trim().min(1).max(40).default("Contact us"),
      business_features: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
      business_cta_label: z.string().trim().min(1).max(40).default("Contact sales") }) },
  limits: { title: "Free usage & file limits", fields: [
      { name: "free_per_day", label: "Free encryptions per day", type: "number" }, { name: "reset_timezone", label: "Daily reset timezone", type: "text", help: "Resets at midnight in this timezone." },
      { name: "free_max_mb", label: "Free max file size (MB)", type: "number" }, { name: "premium_max_mb", label: "Premium max file size (MB)", type: "number" }],
    schema: z.object({ free_per_day: z.number().int().min(0).max(1000), reset_timezone: tz, free_max_mb: z.number().min(1).max(10_000), premium_max_mb: z.number().min(1).max(100_000) }) },
  storage: { title: "Storage & retention", fields: [
      { name: "per_user_gb", label: "Storage per premium user (GB)", type: "number" }, { name: "default_retention_days", label: "Default retention (days)", type: "number" }, { name: "max_retention_days", label: "Maximum retention (days)", type: "number" }],
    schema: z.object({ per_user_gb: z.number().min(0.1).max(10_000), default_retention_days: z.number().int().min(1).max(3650), max_retention_days: z.number().int().min(1).max(3650) }) },
  encryption: { title: "Encryption settings", help: "PBKDF2 iterations can only go up from the secure minimum. Existing files keep the iteration count they were made with.", fields: [
      { name: "iterations", label: "PBKDF2 iterations", type: "number" }, { name: "min_password_length", label: "Minimum password length", type: "number" }],
    schema: z.object({ iterations: z.number().int().min(600_000).max(2_000_000), min_password_length: z.number().int().min(8).max(64) }) },
  navigation: { title: "Navigation & footer", help: 'One link per line as "Label | /path".', fields: [
      { name: "header", label: "Header links", type: "links" }, { name: "footer", label: "Footer links", type: "links" }, { name: "footer_text", label: "Footer text", type: "text" }],
    schema: z.object({ header: links, footer: links, footer_text: z.string().trim().max(200) }) },
  announcement: { title: "Announcement bar", fields: [
      { name: "enabled", label: "Show the announcement bar", type: "bool" }, { name: "text", label: "Announcement text", type: "text" },
      { name: "tone", label: "Style", type: "select", options: ["info", "accent"] }],
    schema: z.object({ enabled: z.boolean(), text: z.string().trim().max(240), tone: z.enum(["info", "accent"]) }) },
  payment_account: { title: "Payment account", help: "Private. Shown only to signed-in users on the checkout page.", fields: [
      { name: "bank", label: "Bank name", type: "text" }, { name: "account_name", label: "Account name", type: "text" },
      { name: "account_number", label: "Account number", type: "text" }, { name: "instructions", label: "Instructions", type: "textarea" }],
    schema: z.object({ bank: z.string().trim().min(1).max(80), account_name: z.string().trim().min(1).max(120), account_number: z.string().trim().min(4).max(40), instructions: z.string().trim().max(1000) }) },
  notifications: { title: "Notifications", help: "In-app notifications are always on. Email sending needs a provider key and is not connected yet.", fields: [
      { name: "email_enabled", label: "Enable email notifications (when a provider is connected)", type: "bool" }],
    schema: z.object({ email_enabled: z.boolean() }) },
};

export const PUBLIC_KEYS = new Set(["company", "hero", "pricing", "limits", "storage", "encryption", "navigation", "announcement"]);

export const CONTENT_SLUGS = [
  { slug: "about", label: "About page" }, { slug: "terms", label: "Terms of service" }, { slug: "privacy", label: "Privacy policy" },
  { slug: "security", label: "Security information" }, { slug: "legal", label: "Legal documents" }, { slug: "faq", label: "FAQ" },
];

export const ADMIN_NAV: ReadonlyArray<readonly [string, string]> = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/payments", "Payments"],
  ["/admin/premium", "Premium access"],
  ["/admin/files", "Encrypted files"],
  ["/admin/support", "Support tickets"],
  ["/admin/releases", "Android releases"],
  ["/admin/settings/hero", "Homepage"],
  ["/admin/settings/pricing", "Pricing & plans"],
  ["/admin/theme", "Design & themes"],
  ["/admin/settings/encryption", "Encryption"],
  ["/admin/settings/limits", "File & free limits"],
  ["/admin/settings/storage", "Storage"],
  ["/admin/settings/company", "Contact & branding"],
  ["/admin/settings/payment_account", "Payment account"],
  ["/admin/settings/navigation", "Navigation & footer"],
  ["/admin/settings/announcement", "Announcement"],
  ["/admin/settings/notifications", "Notifications"],
  ["/admin/content/about", "About page"],
  ["/admin/content/terms", "Terms of service"],
  ["/admin/content/privacy", "Privacy policy"],
  ["/admin/content/security", "Security info"],
  ["/admin/content/faq", "FAQ"],
  ["/admin/content/legal", "Legal documents"],
  ["/admin/audit", "Audit logs"],
  ["/admin/account", "Admin accounts"],
];
