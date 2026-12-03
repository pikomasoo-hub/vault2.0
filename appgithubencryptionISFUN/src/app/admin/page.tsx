import { supabaseServer } from "@/lib/supabase/server";
import Link from "next/link";
import { fmtBytes } from "@/lib/format";

export default async function Overview() {
  const { data: s } = await supabaseServer().rpc("admin_stats");
  const cards: [string, string | number][] = s ? [
    ["Registered users", s.users], ["Premium users", s.premium], ["Payments awaiting review", s.pending_payments], ["Stored files", s.files],
    ["Storage used", fmtBytes(Number(s.storage_bytes))], ["Free uses today", s.free_uses_today], ["Visitors today", s.visitors_today], ["Verified revenue", "₦" + Number(s.approved_total).toLocaleString()],
  ] : [];
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Overview</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([k, v]) => <div key={k} className="rounded-ui border border-line p-4"><p className="text-xs text-muted">{k}</p><p className="mt-1 text-2xl font-semibold">{v}</p></div>)}</div>
      <div className="mt-8 flex flex-wrap gap-2 text-sm"><Link href="/admin/payments" className="rounded-ui bg-brand px-4 py-2 text-bg">Review payments</Link><Link href="/admin/legal" className="rounded-ui border border-line px-4 py-2">Legal documents</Link><Link href="/admin/content/faq" className="rounded-ui border border-line px-4 py-2">FAQ</Link><Link href="/admin/theme" className="rounded-ui border border-line px-4 py-2">Design</Link></div>
      <p className="mt-6 text-sm text-muted">Use the menu to edit pages, pricing, limits, theme, payments and more. Every change is saved to the database and shows on the live site immediately.</p>
    </div>
  );
}
