"use client";
import { useState, useTransition } from "react";
import { FONTS, type ThemeConfig } from "@/lib/theme";
import { themeAction } from "@/app/admin/actions";

const keys = ["bg", "surface", "text", "muted", "border", "primary", "accent"] as const;
const labels: Record<string, string> = { bg: "Background", surface: "Surface", text: "Text", muted: "Muted text", border: "Border", primary: "Primary brand", accent: "Accent" };

export function ThemeEditor({ initial }: { initial: ThemeConfig }) {
  const [cfg, setCfg] = useState<ThemeConfig>(initial);
  const [side, setSide] = useState<"light" | "dark">("light");
  const [msg, setMsg] = useState<{ ok: boolean; m: string } | null>(null);
  const [pending, start] = useTransition();
  const p = cfg[side];
  const run = (intent: "draft" | "publish" | "reset") => start(async () => { const r = await themeAction(intent, JSON.stringify(cfg)); setMsg({ ok: r.ok, m: r.message }); });
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <div className="flex gap-2">{(["light", "dark"] as const).map((s) => <button key={s} type="button" onClick={() => setSide(s)} className={`h-10 rounded-ui border px-4 text-sm capitalize ${side === s ? "border-accent bg-accent/10" : "border-line"}`}>{s} theme</button>)}</div>
        <div className="grid grid-cols-2 gap-3">{keys.map((k) => (
          <label key={k} className="flex items-center justify-between gap-2 rounded-ui border border-line p-2 text-sm">{labels[k]}
            <input type="color" value={p[k]} onChange={(e) => setCfg({ ...cfg, [side]: { ...p, [k]: e.target.value } })} className="h-8 w-10 cursor-pointer bg-transparent" aria-label={`${labels[k]} (${side})`} /></label>))}</div>
        <label className="block text-sm">Corner radius: {cfg.radius}px<input type="range" min={0} max={28} value={cfg.radius} onChange={(e) => setCfg({ ...cfg, radius: Number(e.target.value) })} className="w-full" /></label>
        <label className="block text-sm">Font<select value={cfg.font} onChange={(e) => setCfg({ ...cfg, font: e.target.value as ThemeConfig["font"] })} className="mt-1 h-11 w-full rounded-ui border border-line bg-surface px-3">{Object.keys(FONTS).map((f) => <option key={f}>{f}</option>)}</select></label>
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} onClick={() => run("draft")} className="h-11 rounded-ui border border-line px-5 text-sm">Save draft</button>
          <button disabled={pending} onClick={() => run("publish")} className="h-11 rounded-ui bg-brand px-5 text-sm text-bg">Publish to live site</button>
          <button disabled={pending} onClick={() => { if (confirm("Reset the live theme to defaults?")) run("reset"); }} className="h-11 rounded-ui border border-red-500/40 px-5 text-sm text-red-500">Reset to default</button>
        </div>
        {msg && <p role="status" className={`text-sm ${msg.ok ? "text-accent" : "text-red-500"}`}>{msg.m}</p>}
      </div>
      <div>
        <p className="mb-2 text-sm text-muted">Preview ({side})</p>
        <div className="space-y-4 border p-6" style={{ background: p.bg, color: p.text, borderColor: p.border, borderRadius: cfg.radius, fontFamily: FONTS[cfg.font] }}>
          <h2 className="text-2xl font-semibold">Your files. Your privacy.</h2>
          <p style={{ color: p.muted }}>Encrypt any file in your browser before it goes anywhere.</p>
          <div className="space-y-3 border p-4" style={{ background: p.surface, borderColor: p.border, borderRadius: cfg.radius }}>
            <div className="border-2 border-dashed p-6 text-center" style={{ borderColor: p.border, borderRadius: cfg.radius }}>Drop a file here</div>
            <div className="flex gap-2">
              <span className="px-4 py-2 text-sm" style={{ background: p.primary, color: p.bg, borderRadius: cfg.radius }}>Encrypt file</span>
              <span className="px-4 py-2 text-sm" style={{ background: p.accent, color: p.bg, borderRadius: cfg.radius }}>Download</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
