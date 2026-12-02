import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";

export default async function Audit() {
  const sb = supabaseServer();
  const [{ data: logs }, { data: users }] = await Promise.all([sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200), sb.from("profiles").select("id,email")]);
  const email = new Map(users?.map((u) => [u.id, u.email]));
  return (
    <div><h1 className="mb-6 text-3xl font-semibold tracking-tight">Audit logs</h1>
      <div className="overflow-x-auto rounded-ui border border-line"><table className="w-full text-left text-sm">
        <thead className="text-muted"><tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Entity</th></tr></thead>
        <tbody>{logs?.map((l) => <tr key={l.id} className="border-t border-line"><td className="whitespace-nowrap p-3">{fmtDateTime(l.created_at)}</td><td className="p-3">{l.actor_id ? email.get(l.actor_id) ?? l.actor_id.slice(0, 8) : "system"}</td><td className="p-3">{l.action}</td><td className="p-3 text-muted">{l.entity} {l.entity_id?.slice(0, 12)}</td></tr>)}</tbody></table></div></div>
  );
}
