import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { fmtBytes, fmtDate, fmtDateTime } from "@/lib/format";
import { markAllRead } from "./actions";
export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: { notice?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [settings, { data: prem }, { data: notes }, { data: admin }, filesRes, ticketsRes] = await Promise.all([
    getSettings(),
    sb.from("premium_access").select("activated_at,revoked_at").eq("user_id", user!.id).maybeSingle(),
    sb.from("notifications").select("id,title,body,created_at,read_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(8),
    sb.from("admin_users").select("role").eq("user_id", user!.id).maybeSingle(),
    sb.from("encrypted_files").select("id,size_bytes,trashed_at").eq("owner_id", user!.id).is("trashed_at", null),
    sb.from("support_tickets").select("id", { count: "exact", head: true }).eq("user_id", user!.id).in("status", ["open", "pending"]),
  ]);
  const active = prem && !prem.revoked_at;
  const unread = notes?.filter((n) => !n.read_at).length ?? 0;
  const files = filesRes.data ?? [];
  const storageBytes = files.reduce((n, f) => n + Number(f.size_bytes), 0);
  const quota = (active ? settings.storage?.per_user_gb ?? 5 : 0) * 1024 * 1024 * 1024;
  const pct = quota > 0 ? Math.min(100, Math.round((storageBytes / quota) * 100)) : 0;
  const openTickets = ticketsRes.count ?? 0;
  const cards: { label: string; value: string; href: string; hint?: string }[] = [
    { label: "Plan", value: active ? "Lifetime premium" : "Free", href: active ? "/dashboard/payments" : "/pricing", hint: active ? `Active since ${fmtDate(prem!.activated_at)}` : `${settings.limits.free_per_day} free encryption per day` },
    { label: "Stored files", value: String(files.length), href: "/dashboard/files", hint: active ? `${fmtBytes(storageBytes)} used` : "Premium feature" },
    { label: "Open tickets", value: String(openTickets), href: "/dashboard/support", hint: openTickets ? "We will reply soon" : "No open tickets" },
  ];
  return (
    <div className="space-y-8">
      {searchParams.notice && <p role="status" className="rounded-ui border border-accent/40 bg-accent/10 p-3 text-sm">{searchParams.notice}</p>}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-semibold tracking-tight">Your dashboard</h1><p className="mt-1 text-muted">{user!.email}</p></div>
        <div className="flex flex-wrap gap-2"><Link href="/encrypt" className="btn-primary h-10 px-4">Encrypt a file</Link><Link href="/decrypt" className="btn-outline h-10 px-4">Decrypt</Link>{admin && <Link href="/admin" className="btn-outline h-10 px-4">Admin</Link>}</div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card p-5 transition-colors hover:border-muted">
            <p className="text-xs uppercase tracking-wide text-muted">{c.label}</p>
            <p className="mt-1 text-xl font-semibold">{c.value}</p>
            {c.hint && <p className="mt-1 text-xs text-muted">{c.hint}</p>}
          </Link>
        ))}
      </section>

      {active && (
        <section className="card p-5">
          <div className="flex flex-wrap justify-between gap-2 text-sm"><h2 className="font-medium">Encrypted storage</h2><span className="text-muted">{fmtBytes(storageBytes)} of {settings.storage.per_user_gb} GB</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
          <Link href="/dashboard/files" className="link mt-3 inline-block text-sm">Manage files</Link>
        </section>
      )}

      {!active && (
        <section className="card flex flex-wrap items-center justify-between gap-4 border-accent/50 p-5">
          <div><h2 className="font-medium">Unlock unlimited encryption</h2><p className="mt-1 text-sm text-muted">One-time payment of {settings.pricing.symbol}{settings.pricing.lifetime_price.toLocaleString()} by bank transfer. Verified by an admin.</p></div>
          <Link href="/premium/checkout" className="btn-primary">Get lifetime access</Link>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Notifications {unread > 0 && <span className="text-sm font-normal text-muted">({unread} new)</span>}</h2>
          <div className="flex items-center gap-4 text-sm">{unread > 0 && <form action={markAllRead}><button className="link">Mark all read</button></form>}<Link href="/dashboard/notifications" className="link">View all</Link></div>
        </div>
        {notes?.length ? (
          <ul className="divide-y divide-line rounded-ui border border-line bg-surface">
            {notes.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-4 p-4">
                <div><p className={n.read_at ? "text-muted" : "font-medium"}>{n.title}</p>{n.body && <p className="text-sm text-muted">{n.body}</p>}<p className="mt-1 text-xs text-muted">{fmtDateTime(n.created_at)}</p></div>
                {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
              </li>
            ))}
          </ul>
        ) : <p className="rounded-ui border border-dashed border-line p-6 text-center text-sm text-muted">No notifications yet.</p>}
      </section>
    </div>
  );
}
