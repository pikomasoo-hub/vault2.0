"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Field } from "@/lib/settings-schema";

const input = "min-h-11 w-full rounded-ui border border-line bg-surface px-3";

function ImageField({ name, value }: { name: string; value: string | null }) {
  const [url, setUrl] = useState(value ?? ""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function up(f: File | undefined) {
    if (!f) return; setErr("");
    if (!/^image\/(png|jpeg|webp|x-icon|vnd.microsoft.icon)$/.test(f.type)) return setErr("Use PNG, JPG, WebP or ICO (SVG is not allowed).");
    if (f.size > 1024 * 1024) return setErr("Max 1 MB.");
    setBusy(true);
    const sb = supabaseBrowser(); const path = `${name}-${Date.now()}.${f.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png"}`;
    const { error } = await sb.storage.from("branding").upload(path, f, { contentType: f.type, upsert: true });
    setBusy(false); if (error) return setErr(error.message);
    setUrl(sb.storage.from("branding").getPublicUrl(path).data.publicUrl);
  }
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      {url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt="" className="h-14 w-14 rounded-ui border border-line object-cover" />}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon" onChange={(e) => up(e.target.files?.[0])} className="block text-sm" />
      {busy && <p className="text-xs text-muted">Uploading…</p>}{err && <p className="text-xs text-red-500">{err}</p>}
      {url && <button type="button" onClick={() => setUrl("")} className="text-xs underline">Remove</button>}
    </div>
  );
}

export function SettingsForm({ fields, values, action }: { fields: Field[]; values: Record<string, unknown>; action: (fd: FormData) => Promise<void> }) {
  const [pending, setPending] = useState(false);
  return (
    <form action={action} onSubmit={() => setPending(true)} className="space-y-5">
      {fields.map((f) => {
        const v = values[f.name];
        const text = f.type === "lines" ? (Array.isArray(v) ? v.join("\n") : "") : f.type === "links" ? (Array.isArray(v) ? v.map((l: { label: string; href: string }) => `${l.label} | ${l.href}`).join("\n") : "") : String(v ?? "");
        return (
          <div key={f.name} className="space-y-1">
            <label htmlFor={f.name} className="text-sm font-medium">{f.label}</label>
            {f.type === "textarea" || f.type === "lines" || f.type === "links" ? <textarea id={f.name} name={f.name} defaultValue={text} rows={f.type === "textarea" ? 4 : 6} className={input + " py-2"} /> :
             f.type === "bool" ? <div><input id={f.name} name={f.name} type="checkbox" defaultChecked={!!v} className="h-5 w-5" /></div> :
             f.type === "select" ? <select id={f.name} name={f.name} defaultValue={String(v)} className={input}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select> :
             f.type === "image" ? <ImageField name={f.name} value={(v as string) ?? null} /> :
             <input id={f.name} name={f.name} type={f.type === "number" ? "number" : "text"} step="any" defaultValue={text} className={input} />}
            {f.help && <p className="text-xs text-muted">{f.help}</p>}
          </div>
        );
      })}
      <button disabled={pending} className="h-12 rounded-ui bg-brand px-8 text-bg disabled:opacity-50">{pending ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
