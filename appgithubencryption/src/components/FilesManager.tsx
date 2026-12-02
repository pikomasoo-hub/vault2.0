"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtBytes, fmtDate, sha256Hex } from "@/lib/format";

type Link = { id: string; expires_at: string | null; revoked_at: string | null; created_at: string };
type FileRow = { id: string; storage_path: string; display_name: string | null; size_bytes: number; expires_at: string | null; created_at: string; share_links: Link[] };

export function FilesManager({ files, maxMb, maxDays }: { files: FileRow[]; maxMb: number; maxDays: number }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [fresh, setFresh] = useState<{ id: string; url: string } | null>(null);
  const ok = (m: string) => setMsg({ t: "ok", m }), err = (m: string) => setMsg({ t: "err", m });

  async function upload(list: FileList | null) {
    if (!list) return;
    const { data: { user } } = await sb.auth.getUser(); if (!user) return err("Sign in again.");
    for (const f of Array.from(list)) {
      setBusy("upload");
      try {
        if (f.size > maxMb * 1024 * 1024) throw new Error(`${f.name} is larger than ${maxMb} MB.`);
        const head = new Uint8Array(await f.slice(0, 5).arrayBuffer());
        if (String.fromCharCode(...head.slice(0, 4)) !== "YVLT" || head[4] !== 1) throw new Error(`${f.name} is not an encrypted .yvlt file. Encrypt it first.`);
        const path = `${user.id}/${crypto.randomUUID()}.yvlt`;
        const up = await sb.storage.from("encrypted-files").upload(path, f, { contentType: "application/octet-stream" });
        if (up.error) throw new Error(up.error.message);
        const ins = await sb.from("encrypted_files").insert({ owner_id: user.id, storage_path: path, display_name: f.name, size_bytes: f.size });
        if (ins.error) { await sb.storage.from("encrypted-files").remove([path]); throw new Error(ins.error.message.includes("quota") ? "Storage quota exceeded." : ins.error.message); }
        await sb.from("notifications").insert({ user_id: user.id, type: "file_uploaded", title: "Upload complete", body: f.name });
        ok("Upload complete.");
      } catch (e) { err((e as Error).message); }
    }
    setBusy(null); if (input.current) input.current.value = ""; router.refresh();
  }
  async function download(f: FileRow) {
    const { data, error } = await sb.storage.from("encrypted-files").createSignedUrl(f.storage_path, 60);
    if (error || !data) return err("Could not create a download link.");
    const a = document.createElement("a"); a.href = data.signedUrl; a.download = f.display_name ?? "file.yvlt"; a.click();
  }
  async function del(f: FileRow) {
    if (!confirm(`Delete ${f.display_name ?? "this file"}? This cannot be undone.`)) return;
    await sb.storage.from("encrypted-files").remove([f.storage_path]);
    const { error } = await sb.from("encrypted_files").delete().eq("id", f.id);
    if (error) return err(error.message); ok("File deleted."); router.refresh();
  }
  async function setExpiry(f: FileRow, date: string) {
    const { error } = await sb.from("encrypted_files").update({ expires_at: date ? new Date(date + "T23:59:59").toISOString() : null }).eq("id", f.id);
    if (error) return err(error.message); ok(`Expiry updated (maximum ${maxDays} days from today).`); router.refresh();
  }
  async function share(f: FileRow) {
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const days = Number(prompt("Link valid for how many days? (leave empty for until the file expires)", "7") || 0);
    const expires = days > 0 ? new Date(Date.now() + days * 864e5).toISOString() : null;
    const { error } = await sb.from("share_links").insert({ file_id: f.id, token_hash: await sha256Hex(token), expires_at: expires, created_by: user.id });
    if (error) return err(error.message);
    setFresh({ id: f.id, url: `${location.origin}/s/${token}` }); router.refresh();
  }
  async function revoke(l: Link) {
    const { error } = await sb.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", l.id);
    if (error) return err(error.message); ok("Link revoked."); router.refresh();
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button onClick={() => input.current?.click()} disabled={busy === "upload"} className="h-11 rounded-ui bg-brand px-5 text-bg disabled:opacity-50">{busy === "upload" ? "Uploading…" : "Upload encrypted file"}</button>
        <input ref={input} type="file" accept=".yvlt" multiple hidden onChange={(e) => upload(e.target.files)} />
        <a href="/encrypt" className="text-sm underline">Encrypt a new file</a>
      </div>
      {msg && <p role={msg.t === "err" ? "alert" : "status"} className={`mb-4 rounded-ui border p-3 text-sm ${msg.t === "err" ? "border-red-500/40 bg-red-500/10" : "border-line bg-accent/10"}`}>{msg.m}</p>}
      {fresh && (
        <div className="mb-4 rounded-ui border border-line bg-surface p-4 text-sm">
          <p className="font-medium">Share link created. Copy it now; it won't be shown again.</p>
          <p className="mt-1 break-all font-mono">{fresh.url}</p>
          <p className="mt-2 text-muted">Recipients also need the file's password. Send that separately, never inside the link.</p>
          <button className="mt-2 underline" onClick={() => navigator.clipboard.writeText(fresh.url).then(() => ok("Link copied."))}>Copy link</button>
        </div>
      )}
      {!files.length ? <div className="rounded-ui border border-dashed border-line p-10 text-center text-muted">No stored files yet. Encrypt a file and choose "Save to cloud", or upload an existing .yvlt file.</div> : (
        <ul className="space-y-4">
          {files.map((f) => {
            const soon = f.expires_at && new Date(f.expires_at).getTime() - Date.now() < 7 * 864e5;
            const active = f.share_links.filter((l) => !l.revoked_at && (!l.expires_at || new Date(l.expires_at) > new Date()));
            return (
              <li key={f.id} className="rounded-ui border border-line p-4">
                <div className="flex flex-wrap justify-between gap-2"><span className="truncate font-medium">{f.display_name ?? "Encrypted file"}</span><span className="text-sm text-muted">{fmtBytes(f.size_bytes)}</span></div>
                <p className={`mt-1 text-sm ${soon ? "text-red-500" : "text-muted"}`}>{soon ? "Expires soon: " : "Expires "}{fmtDate(f.expires_at)}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <button onClick={() => download(f)} className="h-9 rounded-ui border border-line px-3">Download</button>
                  <button onClick={() => share(f)} className="h-9 rounded-ui border border-line px-3">Share link</button>
                  <label className="flex items-center gap-1 text-muted">Expiry <input type="date" defaultValue={f.expires_at?.slice(0, 10)} onChange={(e) => setExpiry(f, e.target.value)} className="h-9 rounded-ui border border-line bg-surface px-2" /></label>
                  <button onClick={() => del(f)} className="h-9 rounded-ui border border-red-500/40 px-3 text-red-500">Delete</button>
                </div>
                {active.length > 0 && <ul className="mt-3 space-y-1 text-sm text-muted">{active.map((l) => <li key={l.id} className="flex justify-between"><span>Link from {fmtDate(l.created_at)}{l.expires_at ? ` · expires ${fmtDate(l.expires_at)}` : ""}</span><button onClick={() => revoke(l)} className="underline">Revoke</button></li>)}</ul>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
