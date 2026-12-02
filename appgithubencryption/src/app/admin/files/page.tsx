import { supabaseServer } from "@/lib/supabase/server";
import { fmtBytes, fmtDate } from "@/lib/format";
import { deleteAnyFile } from "../actions";
import { Flash } from "@/components/Flash";

export default async function AdminFiles({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const sb = supabaseServer();
  const [{ data: files }, { data: users }] = await Promise.all([sb.from("encrypted_files").select("*").order("created_at", { ascending: false }).limit(200), sb.from("profiles").select("id,email")]);
  const email = new Map(users?.map((u) => [u.id, u.email]));
  return (
    <div><h1 className="mb-1 text-3xl font-semibold tracking-tight">Encrypted files</h1>
      <p className="mb-4 text-sm text-muted">You can see file metadata only. File contents and names are encrypted and unreadable to administrators.</p>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      {!files?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No stored files.</p> : (
        <ul className="divide-y divide-line rounded-ui border border-line">{files.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div><p className="text-sm">{email.get(f.owner_id)}</p><p className="text-xs text-muted">{fmtBytes(f.size_bytes)} · uploaded {fmtDate(f.created_at)} · expires {fmtDate(f.expires_at)}</p></div>
            <form action={deleteAnyFile.bind(null, f.id, f.storage_path)}><button className="h-9 rounded-ui border border-red-500/40 px-3 text-sm text-red-500">Delete</button></form>
          </li>))}</ul>)}
    </div>
  );
}
