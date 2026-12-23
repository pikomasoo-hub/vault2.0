import { supabaseServer } from "@/lib/supabase/server";
import { fmtBytes, fmtDateTime } from "@/lib/format";
import Link from "next/link";

export default async function Overview() {
  const sb = supabaseServer();
  const [{ data: s }, { count: openTickets }, { data: logs }] = await Promise.all([
    sb.rpc("admin_stats"),
    sb.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "pending"]),
    sb.from("audit_logs").select("id,action,entity,created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  const cards: [string, string | number][] = s ? [
    ["Registered users", s.users], ["Premium users", s.premium], ["Payments awaiting review", s.pending_payments], ["Open support tickets", openTickets ?? 0],
    ["Stored files", s.files], ["Storage used", fmtBytes(Number(s.storage_bytes))], ["Free uses today", s.free_uses_today], ["Verified revenue", "₦" + Number(s.approved_total).toLocaleString()],
  ] : [];
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Overview</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([k, v]) => <div key={k} className="card p-4"><p className="text-xs text-muted">{k}</p><p className="mt-1 text-2xl font-semibold">{v}</p></div>)}</div>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/admin/payments" className="btn-primary h-10 px-4">Review payments</Link>
        <Link href="/admin/support" className="btn-outline h-10 px-4">Support tickets</Link>
        <Link href="/admin/releases" className="btn-outline h-10 px-4">Android releases</Link>
        <Link href="/admin/settings/pricing" className="btn-outline h-10 px-4">Edit pricing</Link>
      </div>
      {logs && logs.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-medium">Recent admin activity</h2>
          <ul className="divide-y divide-line rounded-ui border border-line bg-surface text-sm">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 p-3"><span>{l.action} <span className="text-muted">· {l.entity}</span></span><span className="text-xs text-muted">{fmtDateTime(l.created_at)}</span></li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-8 text-sm text-muted">Every change is saved to the database and shows on the live site immediately after you merge and deploy.</p>
    </div>
  );
}
