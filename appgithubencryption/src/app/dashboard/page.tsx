import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { markAllRead } from "./actions";
export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: { notice?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [{ data: prem }, { data: notes }, { data: admin }] = await Promise.all([
    sb.from("premium_access").select("activated_at,revoked_at").eq("user_id", user!.id).maybeSingle(),
    sb.from("notifications").select("id,title,body,created_at,read_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(15),
    sb.from("admin_users").select("role").eq("user_id", user!.id).maybeSingle(),
  ]);
  const active = prem && !prem.revoked_at;
  const unread = notes?.filter((n) => !n.read_at).length ?? 0;
  return (
    <div className="max-w-2xl space-y-8">
      {searchParams.notice && <p role="status" className="rounded-ui border border-line bg-accent/10 p-3 text-sm">{searchParams.notice}</p>}
      <header><h1 className="text-3xl font-semibold tracking-tight">Your dashboard</h1><p className="mt-1 text-muted">{user!.email}</p></header>
      <section className="rounded-ui border border-line p-5">
        <h2 className="text-sm text-muted">Premium status</h2>
        {active ? <p className="mt-1 text-lg">Lifetime premium active since {fmtDate(prem!.activated_at)}</p> : (
          <><p className="mt-1 text-lg">Free plan</p><Link href="/premium/checkout" className="mt-3 inline-block h-11 rounded-ui bg-brand px-5 leading-[2.75rem] text-bg">Get lifetime access</Link></>
        )}
        <div className="mt-4 flex gap-3 text-sm"><Link className="underline" href="/encrypt">Encrypt a file</Link><Link className="underline" href="/dashboard/files">My files</Link>{admin && <Link className="underline" href="/admin">Admin</Link>}</div>
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="font-medium">Notifications {unread > 0 && <span className="text-sm text-muted">({unread} new)</span>}</h2>
          {unread > 0 && <form action={markAllRead}><button className="text-sm underline">Mark all read</button></form>}</div>
        {notes?.length ? <ul className="divide-y divide-line rounded-ui border border-line">
          {notes.map((n) => <li key={n.id} className="p-4"><p className={n.read_at ? "text-muted" : "font-medium"}>{n.title}</p>{n.body && <p className="text-sm text-muted">{n.body}</p>}<p className="mt-1 text-xs text-muted">{fmtDateTime(n.created_at)}</p></li>)}
        </ul> : <p className="rounded-ui border border-dashed border-line p-6 text-center text-sm text-muted">No notifications yet.</p>}
      </section>
    </div>
  );
}
