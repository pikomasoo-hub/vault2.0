"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { runCrypto } from "@/lib/crypto/client";
import { generatePassword } from "@/lib/crypto/core";
import { supabaseBrowser } from "@/lib/supabase/client";

type Mode = "encrypt" | "decrypt";
type Usage = { unlimited?: boolean; encryption?: { iterations: number; min_password_length: number }; signedIn: boolean; premium: boolean; allowed: boolean; maxBytes: number; remaining?: number; used?: number; limit?: number; resetIn?: number; error?: string };
type Result = { name: string; blob: Blob; url: string; saved?: boolean };

const fmt = (n: number) => (n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB");
const hrs = (s = 0) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.max(1, Math.floor(s / 60))}m`);

export function CryptoTool({ mode, symbol, price }: { mode: Mode; symbol: string; price: number }) {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => fetch(`/api/usage?action=${mode}`).then((r) => r.json()).then(setUsage).catch(() => {}), [mode]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => results.forEach((r) => URL.revokeObjectURL(r.url)), [results]);

  const multi = mode === "encrypt" && usage?.premium;
  const pick = (list: FileList | File[] | null) => {
    if (!list || !list.length) return;
    const arr = Array.from(list);
    setFiles(multi ? arr : arr.slice(0, 1)); setResults([]); setError(null); setLimitHit(false);
  };
  const clear = () => { setFiles([]); setPassword(""); setResults([]); setError(null); setNotice(null); setProgress(0); setLimitHit(false); if (input.current) input.current.value = ""; };
  const flash = (m: string) => { setNotice(m); setTimeout(() => setNotice(null), 2500); };

  async function run() {
    setError(null); setNotice(null); setResults([]); setProgress(0);
    if (!files.length) return setError("Choose a file first.");
    if (!password) return setError(mode === "encrypt" ? "Add a password or generate one." : "Enter the password.");
    const minLen = usage?.encryption?.min_password_length ?? 10;
    if (mode === "encrypt" && password.length < minLen) return setError(`Use a password of at least ${minLen} characters.`);
    setBusy(true);
    try {
      let maxBytes = usage?.maxBytes;
      {
        const u: Usage = await fetch(`/api/usage?action=${mode}`, { method: "POST" }).then((r) => r.json());
        if (u.error) { setError(u.error); return; }
        setUsage(u); maxBytes = u.maxBytes;
        if (!u.allowed) { setLimitHit(true); return; }
      }
      const out: Result[] = [];
      for (let i = 0; i < files.length; i++) {
        const r = await runCrypto(mode, files[i], password, {
          maxBytes, iterations: usage?.encryption?.iterations, onProgress: (d, t) => setProgress(((i + d / t) / files.length) * 100),
        });
        out.push({ name: r.name, blob: r.blob, url: URL.createObjectURL(r.blob) });
      }
      setResults(out); setProgress(100);
    } catch (e) {
      const err = e as { code?: string; message?: string };
      const msg: Record<string, string> = {
        WRONG_PASSWORD: "Incorrect password. Check it and try again.",
        CORRUPTED: "This encrypted file is corrupted or has been modified.",
        UNSUPPORTED: "This isn't a file encrypted by this service.",
        TOO_LARGE: `This file is too large for your plan (limit ${fmt(usage?.maxBytes ?? 0)}).`,
        ENCRYPT_FAILED: "Encryption failed. Try again, or use a smaller file.",
        DECRYPT_FAILED: "Decryption failed. Try again.",
      };
      setError((err.code && msg[err.code]) || err.message || "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function saveToCloud(i: number) {
    const sb = supabaseBrowser();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return setError("Sign in to save files.");
    const r = results[i];
    const path = `${user.id}/${crypto.randomUUID()}.yvlt`;
    const up = await sb.storage.from("encrypted-files").upload(path, r.blob, { contentType: "application/octet-stream" });
    if (up.error) return setError("Upload failed: " + up.error.message);
    const ins = await sb.from("encrypted_files").insert({ owner_id: user.id, storage_path: path, display_name: r.name, size_bytes: r.blob.size });
    if (ins.error) { await sb.storage.from("encrypted-files").remove([path]); return setError("Could not save: " + ins.error.message); }
    await sb.from("notifications").insert({ user_id: user.id, type: "file_uploaded", title: "Upload complete", body: r.name });
    setResults((rs) => rs.map((x, j) => (j === i ? { ...x, saved: true } : x)));
    flash("Saved to your encrypted storage.");
  }

  const noun = mode === "encrypt" ? "encryption" : "decryption";
  const blocked = limitHit || (!!usage && !usage.premium && !usage.unlimited && (usage.allowed === false || usage.remaining === 0));
  const used = blocked;
  return (
    <div className="mx-auto max-w-xl py-10">
      <p aria-live="polite" className="mb-4 text-sm text-muted">
        {!usage ? " " : usage.premium ? `Premium: unlimited ${noun}` : usage.unlimited ? `Free ${noun} is unlimited` :
          blocked ? `You've used your free ${noun} for today.` :
          `${usage.remaining ?? 1} free ${noun}${(usage.remaining ?? 1) === 1 ? "" : "s"} available today`}
      </p>

      <div
        role="button" tabIndex={0} aria-label="Choose or drop a file"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
        className={`flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-ui border-2 border-dashed p-6 text-center transition-colors ${drag ? "border-accent bg-accent/10" : "border-line hover:border-muted"}`}
      >
        {files.length ? (
          <ul className="w-full space-y-1 text-sm">
            {files.map((f) => <li key={f.name + f.size} className="flex justify-between gap-4"><span className="truncate">{f.name}</span><span className="text-muted">{fmt(f.size)}</span></li>)}
          </ul>
        ) : (
          <>
            <p className="text-lg font-medium">{mode === "encrypt" ? "Drop a file to encrypt" : "Drop an encrypted file"}</p>
            <p className="text-sm text-muted">or tap to browse{usage ? ` · up to ${fmt(usage.maxBytes)}` : ""}</p>
          </>
        )}
        <input ref={input} type="file" hidden multiple={!!multi} accept={mode === "decrypt" ? ".yvlt" : undefined} onChange={(e) => pick(e.target.files)} />
      </div>

      <div className="mt-6 space-y-3">
        <label htmlFor="pw" className="text-sm font-medium">{mode === "encrypt" ? "Password" : "Decryption password"}</label>
        <div className="flex gap-2">
          <input id="pw" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" spellCheck={false}
            className="h-12 min-w-0 flex-1 rounded-ui border border-line bg-surface px-4 font-mono text-sm" />
          <button type="button" onClick={() => setShow(!show)} className="h-12 rounded-ui border border-line px-3 text-sm">{show ? "Hide" : "Show"}</button>
        </div>
        {mode === "encrypt" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setPassword(generatePassword()); setShow(true); }} className="h-10 rounded-ui border border-line px-4 text-sm">Generate password</button>
            <button type="button" disabled={!password} onClick={() => navigator.clipboard.writeText(password).then(() => flash("Password copied"), () => setError("Couldn't copy. Select and copy it manually."))}
              className="h-10 rounded-ui border border-line px-4 text-sm disabled:opacity-40">Copy password</button>
          </div>
        )}
        {mode === "encrypt" && <p className="text-xs text-muted">We never see or store this password. If you lose it, your file cannot be recovered.</p>}
      </div>

      <div className="mt-6 flex gap-2">
        <button onClick={run} disabled={busy || blocked} className="h-12 flex-1 rounded-ui bg-brand px-6 text-bg disabled:opacity-50">
          {busy ? "Working…" : blocked ? "Free limit reached" : mode === "encrypt" ? "Encrypt file" : "Decrypt file"}
        </button>
        <button onClick={clear} disabled={busy} className="h-12 rounded-ui border border-line px-5">Clear file</button>
      </div>

      {busy && (
        <div className="mt-4" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="mt-1 text-xs text-muted">{Math.round(progress)}% · processing in your browser</p>
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
      {notice && <p role="status" className="mt-4 text-sm text-accent">{notice}</p>}

      {results.length > 0 && (
        <div className="mt-6 space-y-3 rounded-ui border border-line bg-surface p-4">
          {results.map((r, i) => (
            <div key={r.url} className="flex flex-wrap items-center justify-between gap-3">
              <span className="truncate text-sm">{r.name} <span className="text-muted">({fmt(r.blob.size)})</span></span>
              <span className="flex gap-2">
                {mode === "encrypt" && usage?.premium && (
                  <button disabled={r.saved} onClick={() => saveToCloud(i)} className="h-10 rounded-ui border border-line px-4 text-sm disabled:opacity-50">{r.saved ? "Saved" : "Save to cloud"}</button>
                )}
                <a href={r.url} download={r.name} className="h-10 rounded-ui bg-accent px-4 text-sm leading-10 text-bg">{mode === "encrypt" ? "Download encrypted file" : "Download file"}</a>
              </span>
            </div>
          ))}
        </div>
      )}

      {(used || limitHit) && (
        <div className="mt-8 rounded-ui border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold">Your file is safe, nothing was deleted.</h2>
          <p className="mt-1 text-sm text-muted">Your free {noun} resets in {hrs(usage?.resetIn)}. Or unlock unlimited encryption for {symbol}{price.toLocaleString()}, one time.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/pricing" className="h-11 rounded-ui bg-brand px-5 leading-[2.75rem] text-bg">Get lifetime access</Link>
            {!usage?.signedIn && <Link href="/register" className="h-11 rounded-ui border border-line px-5 leading-[2.75rem]">Create account</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
