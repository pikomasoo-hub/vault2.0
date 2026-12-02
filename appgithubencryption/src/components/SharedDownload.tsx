"use client";
import { useState } from "react";
import { runCrypto } from "@/lib/crypto/client";

export function SharedDownload({ url, size }: { url: string; size: number }) {
  const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false); const [p, setP] = useState(0); const [err, setErr] = useState<string | null>(null);
  const save = (blob: Blob, name: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  async function go() {
    setErr(null); if (!pw) return setErr("Enter the password you were given.");
    setBusy(true);
    try {
      const res = await fetch(url); if (!res.ok) throw new Error("This link has expired. Ask the sender for a new one.");
      const blob = await res.blob();
      const r = await runCrypto("decrypt", new File([blob], "shared.yvlt"), pw, { onProgress: (d, t) => setP((d / t) * 100) });
      save(r.blob, r.name);
    } catch (e) {
      const c = (e as { code?: string }).code;
      setErr(c === "WRONG_PASSWORD" ? "Incorrect password." : c === "CORRUPTED" ? "The file is corrupted or has been modified." : (e as Error).message);
    } finally { setBusy(false); }
  }
  return (
    <div className="mt-6 space-y-3">
      <label htmlFor="spw" className="text-sm font-medium">Password</label>
      <input id="spw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" className="h-12 w-full rounded-ui border border-line bg-surface px-4" />
      <button onClick={go} disabled={busy} className="h-12 w-full rounded-ui bg-brand text-bg disabled:opacity-50">{busy ? `Decrypting… ${Math.round(p)}%` : "Download and decrypt"}</button>
      {err && <p role="alert" className="rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      <p className="text-xs text-muted">Decryption happens in your browser. The password is never sent to us. Encrypted size: {(size / 1e6).toFixed(1)} MB.</p>
    </div>
  );
}
