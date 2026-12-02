import type { Metadata } from "next";
import { createHash } from "crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { SharedDownload } from "@/components/SharedDownload";
export const metadata: Metadata = { title: "Shared file", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Shared({ params }: { params: { token: string } }) {
  const unavailable = <div className="py-24 text-center"><h1 className="text-2xl font-semibold">This link is unavailable</h1><p className="mt-2 text-muted">It may have expired or been revoked.</p></div>;
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(params.token)) return unavailable;
  const sb = supabaseServer();
  const { data } = await sb.rpc("get_share", { p_token_hash: createHash("sha256").update(params.token).digest("hex") });
  if (!data) return unavailable;
  const { data: signed } = await sb.storage.from("encrypted-files").createSignedUrl(data.path, 300);
  if (!signed) return unavailable;
  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Someone shared an encrypted file</h1>
      <p className="mt-2 text-muted">Enter the password the sender gave you to unlock it.</p>
      <SharedDownload url={signed.signedUrl} size={data.size} />
    </div>
  );
}
