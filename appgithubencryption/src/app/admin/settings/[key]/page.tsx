import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS } from "@/lib/settings-schema";
import { SettingsForm } from "@/components/SettingsForm";
import { Flash } from "@/components/Flash";
import { saveSection } from "../../actions";

export default async function SettingsPage({ params, searchParams }: { params: { key: string }; searchParams: { ok?: string; error?: string } }) {
  await requireAdmin();
  const sec = SECTIONS[params.key]; if (!sec) notFound();
  const { data } = await supabaseServer().from("site_settings").select("value").eq("key", params.key).maybeSingle();
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-semibold tracking-tight">{sec.title}</h1>
      {sec.help && <p className="mt-1 text-sm text-muted">{sec.help}</p>}
      <div className="mt-6"><Flash ok={searchParams.ok} error={searchParams.error} />
        <SettingsForm fields={sec.fields} values={(data?.value ?? {}) as Record<string, unknown>} action={saveSection.bind(null, params.key)} /></div>
    </div>
  );
}
