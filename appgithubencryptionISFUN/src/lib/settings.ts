import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { themeToCss } from "@/lib/theme";

export type Settings = {
  company: { name: string; owner: string; email: string; phone: string; logo_url: string | null; favicon_url: string | null };
  hero: { headline: string; description: string; primary_cta: string; secondary_cta: string; layout?: "left" | "center" };
  pricing: { symbol: string; lifetime_price: number; features: string[] };
  limits: { free_per_day: number; reset_timezone: string; free_max_mb: number; premium_max_mb: number; limit_decrypt?: boolean };
  storage: { per_user_gb: number; default_retention_days: number; max_retention_days: number };
  encryption: { iterations: number; min_password_length: number };
  navigation: { header: { label: string; href: string }[]; footer: { label: string; href: string }[]; footer_text: string };
  announcement: { enabled: boolean; text: string; tone: string };
};

// Public content is read with a cookie-free client and cached, so pages don't wait on the database.
// Admin saves call revalidateTag("site"), so edits appear immediately.
const pub = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const DEFAULTS: Settings = {
  company: { name: "YungAdz Agency", owner: "", email: "", phone: "", logo_url: null, favicon_url: null },
  hero: { headline: "Your files. Your privacy. Your control.", description: "Encrypt any file in your browser before it goes anywhere.", primary_cta: "Encrypt a file", secondary_cta: "Decrypt a file", layout: "left" },
  pricing: { symbol: "₦", lifetime_price: 999, features: [] },
  limits: { free_per_day: 1, reset_timezone: "Africa/Lagos", free_max_mb: 100, premium_max_mb: 2048, limit_decrypt: true },
  storage: { per_user_gb: 5, default_retention_days: 90, max_retention_days: 365 },
  encryption: { iterations: 600000, min_password_length: 10 },
  navigation: { header: [], footer: [], footer_text: "" },
  announcement: { enabled: false, text: "", tone: "info" },
};
const OPTS = { tags: ["site"], revalidate: 300 };

const loadSettings = unstable_cache(async () => {
  const { data } = await pub().from("site_settings").select("key,value").eq("is_public", true);
  return { ...DEFAULTS, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) } as Settings;
}, ["site-settings"], OPTS);

const loadThemeCss = unstable_cache(async () => {
  const { data } = await pub().from("theme_settings").select("config").eq("mode", "published").maybeSingle();
  try { return data ? themeToCss(data.config) : ""; } catch { return ""; }
}, ["site-theme-css"], OPTS);

const loadPage = unstable_cache(async (slug: string) => {
  const { data } = await pub().from("site_content").select("title,body_md").eq("slug", slug).eq("published", true).maybeSingle();
  return data;
}, ["site-page"], OPTS);

export const getSettings = cache(loadSettings);
export const getPublishedThemeCss = cache(loadThemeCss);
export const getPage = cache(loadPage);

const loadDocs = unstable_cache(async () => {
  const { data } = await pub().from("site_content").select("slug,title").like("slug", "doc-%").eq("published", true).order("title");
  return (data ?? []) as { slug: string; title: string }[];
}, ["site-docs"], OPTS);
export const getDocs = cache(loadDocs);
