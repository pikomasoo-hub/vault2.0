import "server-only";
import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { themeToCss } from "@/lib/theme";

export type Settings = {
  company: { name: string; owner: string; email: string; phone: string; logo_url: string | null; favicon_url: string | null };
  hero: { headline: string; description: string; primary_cta: string; secondary_cta: string; layout?: "left" | "center" };
  pricing: { symbol: string; lifetime_price: number; features: string[]; business_price_label?: string; business_features?: string[]; business_cta_label?: string };
  limits: { free_per_day: number; reset_timezone: string; free_max_mb: number; premium_max_mb: number };
  navigation: { header: { label: string; href: string }[]; footer: { label: string; href: string }[]; footer_text: string };
  storage: { per_user_gb: number; default_retention_days: number; max_retention_days: number };
  encryption: { iterations: number; min_password_length: number };
  announcement: { enabled: boolean; text: string; tone: string };
};

/** One query per request for all public settings. Single source of truth for company details. */
export const getSettings = cache(async (): Promise<Settings> => {
  const { data } = await supabaseServer().from("site_settings").select("key,value").eq("is_public", true);
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Settings;
});

export const getPublishedThemeCss = cache(async (): Promise<string> => {
  const { data } = await supabaseServer().from("theme_settings").select("config").eq("mode", "published").maybeSingle();
  try { return data ? themeToCss(data.config) : ""; } catch { return ""; } // invalid config falls back to defaults in CSS
});

export const getPage = cache(async (slug: string) => {
  const { data } = await supabaseServer().from("site_content").select("title,body_md").eq("slug", slug).eq("published", true).maybeSingle();
  return data;
});
