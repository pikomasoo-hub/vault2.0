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
    <div className="max-w-xl rounded-ui border border-line p-8"><h1 className="text-2xl font-semibold">Encrypted cloud storage is a premium feature</h1>
      <p className="mt-2 text-muted">Store encrypted files privately and share them with unguessable links.</p>
      <Link href="/pricing" className="mt-5 inline-block h-11 rounded-ui bg-brand px-5 leading-[2.75rem] text-bg">See pricing</Link></div>
  );
  const { data: files } = await sb.from("encrypted_files").select("id,storage_path,display_name,size_bytes,expires_at,created_at,share_links(id,expires_at,revoked_at,created_at)").order("created_at", { ascending: false });
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">My encrypted files</h1>
      <FilesManager files={(files ?? []) as never} maxMb={s.limits.premium_max_mb} maxDays={s.storage?.max_retention_days ?? 365} />
    </div>
  );
}
