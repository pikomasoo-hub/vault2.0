import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { FilesManager } from "@/components/FilesManager";
export const metadata: Metadata = { title: "My files" };

export default async function Files() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [{ data: prem }, s] = await Promise.all([sb.from("premium_access").select("id").eq("user_id", user!.id).is("revoked_at", null).maybeSingle(), getSettings()]);
  if (!prem) return (
    <div className="max-w-xl rounded-ui border border-line bg-surface p-8"><h1 className="text-2xl font-semibold">Encrypted cloud storage is a premium feature</h1>
      <p className="mt-2 text-muted">Store encrypted files privately, organise them in folders and share them with unguessable links.</p>
      <Link href="/pricing" className="btn-primary mt-5 inline-flex">See pricing</Link></div>
  );
  const [{ data: files }, { data: folders }] = await Promise.all([
    sb.from("encrypted_files").select("id,storage_path,display_name,size_bytes,expires_at,created_at,folder_id,mime_type,trashed_at,share_links(id,label,expires_at,revoked_at,created_at,access_count,last_accessed_at)").order("created_at", { ascending: false }),
    sb.from("folders").select("id,name,created_at").order("name"),
  ]);
  return (
    <div>
      <h1 className="mb-1 text-3xl font-semibold tracking-tight">My encrypted files</h1>
      <p className="mb-6 text-sm text-muted">Files are encrypted on your device. You can rename, move, trash and share them here.</p>
      <FilesManager files={(files ?? []) as never} folders={folders ?? []} maxMb={s.limits.premium_max_mb} maxDays={s.storage?.max_retention_days ?? 365} quotaBytes={(s.storage?.per_user_gb ?? 5) * 1024 * 1024 * 1024} />
    </div>
  );
}
