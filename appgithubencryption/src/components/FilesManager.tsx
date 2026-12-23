"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtBytes, fmtDate, sha256Hex } from "@/lib/format";

type Link = { id: string; label: string | null; expires_at: string | null; revoked_at: string | null; created_at: string; access_count: number; last_accessed_at: string | null };
type FileRow = { id: string; storage_path: string; display_name: string | null; size_bytes: number; expires_at: string | null; created_at: string; folder_id: string | null; mime_type: string | null; trashed_at: string | null; share_links: Link[] };
type Folder = { id: string; name: string; created_at: string };

export function FilesManager({ files, folders, maxMb, maxDays, quotaBytes }: { files: FileRow[]; folders: Folder[]; maxMb: number; maxDays: number; quotaBytes: number }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [fresh, setFresh] = useState<{ id: string; url: string } | null>(null);
  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [tab, setTab] = useState<"active" | "trash">("active");
  const [newFolder, setNewFolder] = useState("");
  const ok = (m: string) => setMsg({ t: "ok", m }), err = (m: string) => setMsg({ t: "err", m });
  const used = files.filter((f) => !f.trashed_at).reduce((n, f) => n + f.size_bytes, 0);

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
        const ins = await sb.from("encrypted_files").insert({ owner_id: user.id, storage_path: path, display_name: f.name, size_bytes: f.size, mime_type: f.type || "application/octet-stream", folder_id: folderFilter !== "all" && folderFilter !== "none" ? folderFilter : null });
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
  async function rename(f: FileRow) {
    const name = prompt("New file name", f.display_name ?? "file.yvlt");
    if (!name || !name.trim()) return;
    const { error } = await sb.from("encrypted_files").update({ display_name: name.trim().slice(0, 160) }).eq("id", f.id);
    if (error) return err(error.message); ok("File renamed."); router.refresh();
  }
  async function move(f: FileRow, folderId: string) {
    const { error } = await sb.from("encrypted_files").update({ folder_id: folderId || null }).eq("id", f.id);
    if (error) return err(error.message); ok(folderId ? "File moved." : "File removed from folder."); router.refresh();
  }
  async function setExpiry(f: FileRow, date: string) {
    const { error } = await sb.from("encrypted_files").update({ expires_at: date ? new Date(date + "T23:59:59").toISOString() : null }).eq("id", f.id);
    if (error) return err(error.message); ok(`Expiry updated (maximum ${maxDays} days from today).`); router.refresh();
  }
  async function trash(f: FileRow) {
    const { error } = await sb.from("encrypted_files").update({ trashed_at: new Date().toISOString() }).eq("id", f.id);
    if (error) return err(error.message); ok("Moved to trash. Shared links stop working until you restore it."); router.refresh();
  }
  async function restore(f: FileRow) {
    const { error } = await sb.from("encrypted_files").update({ trashed_at: null }).eq("id", f.id);
    if (error) return err(error.message); ok("File restored."); router.refresh();
  }
  async function del(f: FileRow) {
    if (!confirm(`Delete ${f.display_name ?? "this file"} forever? This cannot be undone.`)) return;
    await sb.storage.from("encrypted-files").remove([f.storage_path]);
    const { error } = await sb.from("encrypted_files").delete().eq("id", f.id);
    if (error) return err(error.message); ok("File deleted forever."); router.refresh();
  }
  async function share(f: FileRow) {
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const label = prompt("Label for this share link (optional, for your own reference)", "") ?? "";
    if (label === null) return;
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const days = Number(prompt("Link valid for how many days? (leave empty for until the file expires)", "7") || 0);
    const expires = days > 0 ? new Date(Date.now() + days * 864e5).toISOString() : null;
    const { error } = await sb.from("share_links").insert({ file_id: f.id, token_hash: await sha256Hex(token), expires_at: expires, created_by: user.id, label: label.trim().slice(0, 80) || null });
    if (error) return err(error.message);
    setFresh({ id: f.id, url: `${location.origin}/s/${token}` }); router.refresh();
  }
  async function revoke(l: Link) {
    const { error } = await sb.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", l.id);
    if (error) return err(error.message); ok("Link revoked."); router.refresh();
  }
  async function createFolder(e: React.FormEvent) {
    e.preventDefault();
    const name = newFolder.trim();
    if (!name) return;
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const { error } = await sb.from("folders").insert({ owner_id: user.id, name: name.slice(0, 60) });
    if (error) return err(error.message);
    setNewFolder(""); ok("Folder created."); router.refresh();
  }
  async function deleteFolder(id: string) {
    if (!confirm("Delete this folder? Files inside are kept and moved out of the folder.")) return;
    const { error } = await sb.from("folders").delete().eq("id", id);
    if (error) return err(error.message); ok("Folder deleted."); setFolderFilter("all"); router.refresh();
  }

  const shown = files.filter((f) => {
    if (tab === "active" ? f.trashed_at : !f.trashed_at) return false;
    if (folderFilter === "none" && f.folder_id) return false;
    if (folderFilter !== "all" && folderFilter !== "none" && f.folder_id !== folderFilter) return false;
    return !search || (f.display_name ?? "").toLowerCase().includes(search.toLowerCase());
  });
  const pct = quotaBytes > 0 ? Math.min(100, Math.round((used / quotaBytes) * 100)) : 0;

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <div className="flex justify-between text-sm"><span className="font-medium">Storage</span><span className="text-muted">{fmtBytes(used)} of {fmtBytes(quotaBytes)}</span></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => input.current?.click()} disabled={busy === "upload"} className="btn-primary h-10 px-4">{busy === "upload" ? "Uploading…" : "Upload encrypted file"}</button>
        <input ref={input} type="file" accept=".yvlt" multiple hidden onChange={(e) => upload(e.target.files)} />
        <a href="/encrypt" className="btn-outline h-10 px-4">Encrypt a new file</a>
        <div className="ml-auto flex rounded-ui border border-line p-0.5 text-sm">
          <button onClick={() => setTab("active")} className={`rounded-ui px-3 py-1.5 ${tab === "active" ? "bg-accent/15 text-accent" : "text-muted"}`}>Files</button>
          <button onClick={() => setTab("trash")} className={`rounded-ui px-3 py-1.5 ${tab === "trash" ? "bg-accent/15 text-accent" : "text-muted"}`}>Trash ({files.filter((f) => f.trashed_at).length})</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search files" aria-label="Search files" className="input h-10 max-w-xs" />
        <select value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)} aria-label="Filter by folder" className="input h-10 w-auto">
          <option value="all">All folders</option>
          <option value="none">No folder</option>
          {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        {folders.length > 0 && folderFilter !== "all" && folderFilter !== "none" && (
          <button onClick={() => deleteFolder(folderFilter)} className="btn-danger h-10 px-4">Delete folder</button>
        )}
        <form onSubmit={createFolder} className="flex gap-2">
          <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)} placeholder="New folder name" aria-label="New folder name" maxLength={60} className="input h-10 w-40" />
          <button className="btn-outline h-10 px-4">Add folder</button>
        </form>
      </div>

      {msg && <p role={msg.t === "err" ? "alert" : "status"} className={`rounded-ui border p-3 text-sm ${msg.t === "err" ? "border-red-500/40 bg-red-500/10" : "border-line bg-accent/10"}`}>{msg.m}</p>}
      {fresh && (
        <div className="rounded-ui border border-accent/40 bg-accent/5 p-4 text-sm">
          <p className="font-medium">Share link created. Copy it now; it will not be shown again.</p>
          <p className="mt-1 break-all font-mono text-xs">{fresh.url}</p>
          <button onClick={() => navigator.clipboard.writeText(fresh.url).then(() => ok("Link copied."), () => err("Could not copy. Select and copy it manually."))} className="btn-outline mt-2 h-9 px-3">Copy link</button>
          <p className="mt-2 text-muted">Recipients also need the file password. Send it separately, never with the link.</p>
        </div>
      )}

      {!shown.length ? (
        <p className="rounded-ui border border-dashed border-line p-8 text-center text-sm text-muted">{tab === "trash" ? "Trash is empty." : "No files here yet. Encrypt a file and upload the .yvlt file, or save it to the cloud from the encrypt page."}</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((f) => {
            const folder = folders.find((x) => x.id === f.folder_id);
            const activeLinks = (f.share_links ?? []).filter((l) => !l.revoked_at);
            return (
              <li key={f.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{f.display_name ?? "Untitled.yvlt"}</p>
                    <p className="mt-0.5 text-xs text-muted">{fmtBytes(f.size_bytes)} · uploaded {fmtDate(f.created_at)} · expires {fmtDate(f.expires_at)}{folder ? ` · ${folder.name}` : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tab === "active" ? (
                      <>
                        <button onClick={() => download(f)} className="btn-outline h-9 px-3">Download</button>
                        <button onClick={() => share(f)} className="btn-outline h-9 px-3">Share</button>
                        <button onClick={() => rename(f)} className="btn-outline h-9 px-3">Rename</button>
                        <button onClick={() => trash(f)} className="btn-outline h-9 px-3 text-muted">Trash</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => restore(f)} className="btn-outline h-9 px-3">Restore</button>
                        <button onClick={() => del(f)} className="btn-danger h-9 px-3">Delete forever</button>
                      </>
                    )}
                  </div>
                </div>
                {tab === "active" && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-sm">
                    <label className="flex items-center gap-2 text-xs text-muted">Folder
                      <select value={f.folder_id ?? ""} onChange={(e) => move(f, e.target.value)} className="input h-9 w-auto py-0 text-xs">
                        <option value="">No folder</option>
                        {folders.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-muted">Expiry
                      <input type="date" defaultValue={f.expires_at ? new Date(f.expires_at).toISOString().slice(0, 10) : ""} onChange={(e) => e.target.value && setExpiry(f, e.target.value)} className="input h-9 w-auto py-0 text-xs" />
                    </label>
                    {activeLinks.length > 0 && (
                      <ul className="flex w-full flex-col gap-1.5">
                        {activeLinks.map((l) => (
                          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-ui bg-line/30 px-3 py-2 text-xs">
                            <span>{l.label || "Share link"} · expires {fmtDate(l.expires_at)} · {l.access_count} {l.access_count === 1 ? "access" : "accesses"}</span>
                            <button onClick={() => revoke(l)} className="underline text-red-500">Revoke</button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
