import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtBytes, fmtDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { saveRelease, toggleRelease, deleteRelease } from "../extra-actions";
export const metadata: Metadata = { title: "Android releases" };

export default async function AdminReleases({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  await requireAdmin(["owner", "admin"]);
  const { data: releases } = await supabaseServer().from("app_releases").select("*").order("created_at", { ascending: false }).limit(50);
  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-3xl font-semibold tracking-tight">Android releases</h1>
      <p className="mb-4 text-sm text-muted">Paste the APK link after the GitHub Actions build finishes. The download page shows the newest published release. Do not add a link until the APK file is real and reachable.</p>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      <form action={saveRelease} className="card space-y-4 p-5">
        <h2 className="font-medium">Add a release</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="version" className="label">Version</label><input id="version" name="version" required placeholder="1.0.0" maxLength={40} className="input" /></div>
          <div><label htmlFor="size_bytes" className="label">APK size in bytes (optional)</label><input id="size_bytes" name="size_bytes" type="number" min={1} className="input" /></div>
        </div>
        <div><label htmlFor="download_url" className="label">APK download URL (https)</label><input id="download_url" name="download_url" type="url" required placeholder="https://github.com/pikomasoo-hub/vault2.0/releases/download/android-latest/yungadz-vault.apk" className="input" /></div>
        <div><label htmlFor="notes" className="label">Release notes (optional)</label><textarea id="notes" name="notes" rows={3} maxLength={4000} className="w-full rounded-ui border border-line bg-surface p-3 text-sm" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked className="h-4 w-4" /> Publish on the download page</label>
        <button className="btn-primary">Save release</button>
      </form>
      <h2 className="mb-3 mt-8 font-medium">Releases</h2>
      {!releases?.length ? <p className="rounded-ui border border-dashed border-line p-6 text-center text-sm text-muted">No releases yet.</p> : (
        <ul className="space-y-3">
          {releases.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">Version {r.version} {r.published ? <span className="badge ml-1 border-accent/40 text-accent">Published</span> : <span className="badge ml-1">Hidden</span>}</p>
                <div className="flex gap-2">
                  <form action={toggleRelease}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="published" value={String(r.published)} /><button className="btn-outline h-9 px-3">{r.published ? "Hide" : "Publish"}</button></form>
                  <form action={deleteRelease}><input type="hidden" name="id" value={r.id} /><button className="btn-danger h-9 px-3">Delete</button></form>
                </div>
              </div>
              <p className="mt-1 break-all text-xs text-muted">{r.download_url}</p>
              <p className="mt-1 text-xs text-muted">{r.size_bytes ? `${fmtBytes(Number(r.size_bytes))} · ` : ""}added {fmtDateTime(r.created_at)}</p>
              {r.notes && <p className="mt-2 whitespace-pre-line text-sm">{r.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
