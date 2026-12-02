import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { themeSchema } from "@/lib/theme";
import { ThemeEditor } from "@/components/ThemeEditor";

export default async function ThemePage() {
  await requireAdmin();
  const { data } = await supabaseServer().from("theme_settings").select("config").eq("mode", "draft").maybeSingle();
  const parsed = themeSchema.safeParse(data?.config);
  const fallback = { radius: 14, font: "inter" as const, light: { bg: "#fafaf9", surface: "#ffffff", text: "#1c1917", muted: "#78716c", border: "#e7e5e4", primary: "#1c1917", accent: "#0d9488" }, dark: { bg: "#0c0a09", surface: "#171412", text: "#fafaf9", muted: "#a8a29e", border: "#292524", primary: "#fafaf9", accent: "#2dd4bf" } };
  return (
    <div><h1 className="mb-1 text-3xl font-semibold tracking-tight">Design & themes</h1>
      <p className="mb-6 text-sm text-muted">Colors, corners and a safe list of fonts. Preview here, then publish. No custom code is accepted.</p>
      <ThemeEditor initial={parsed.success ? parsed.data : fallback} /></div>
  );
}
