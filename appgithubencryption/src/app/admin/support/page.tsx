import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
export const metadata: Metadata = { title: "Support tickets" };

const TABS = ["open", "pending", "resolved", "closed"] as const;
export default async function AdminSupport({ searchParams }: { searchParams: { ok?: string; error?: string; status?: string } }) {
  await requireAdmin();
  const sb = supabaseServer();
  const status = TABS.includes(searchParams.status as (typeof TABS)[number]) ? searchParams.status! : "open";
  const [{ data: tickets }, { data: users }] = await Promise.all([
    sb.from("support_tickets").select("id,user_id,subject,category,status,created_at,updated_at").eq("status", status).order("updated_at", { ascending: false }).limit(100),
    sb.from("profiles").select("id,email"),
  ]);
  const email = new Map((users ?? []).map((u) => [u.id, u.email]));
  return (
    <div>
      <h1 className="mb-1 text-3xl font-semibold tracking-tight">Support tickets</h1>
      <p className="mb-4 text-sm text-muted">Reply to customers and update ticket status. Customers get an in-app notification for every reply.</p>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      <div className="mb-5 flex gap-2 text-sm">
        {TABS.map((s) => <Link key={s} href={`?status=${s}`} className={`rounded-ui border px-4 py-2 capitalize ${s === status ? "border-accent bg-accent/10" : "border-line"}`}>{s}</Link>)}
      </div>
      {!tickets?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No {status} tickets.</p> : (
        <ul className="divide-y divide-line rounded-ui border border-line bg-surface">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link href={`/admin/support/${t.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-line/30">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.subject}</p>
                  <p className="text-xs text-muted">{email.get(t.user_id) ?? t.user_id.slice(0, 8)} · {t.category} · updated {fmtDateTime(t.updated_at)}</p>
                </div>
                <span className="text-xs uppercase tracking-wide text-muted">{t.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
