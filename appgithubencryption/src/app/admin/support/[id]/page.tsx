import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { replyTicketAdmin, setTicketStatus } from "../../extra-actions";
export const metadata: Metadata = { title: "Support ticket" };
export const dynamic = "force-dynamic";

export default async function AdminTicket({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; error?: string } }) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const sb = supabaseServer();
  const { data: ticket } = await sb.from("support_tickets").select("id,user_id,subject,category,status,created_at").eq("id", params.id).maybeSingle();
  if (!ticket) notFound();
  const [{ data: messages }, { data: profile }] = await Promise.all([
    sb.from("support_messages").select("id,author_id,body,is_staff,created_at").eq("ticket_id", params.id).order("created_at"),
    sb.from("profiles").select("email,display_name").eq("id", ticket.user_id).maybeSingle(),
  ]);
  return (
    <div className="max-w-3xl">
      <Link href="/admin/support" className="link text-sm">← All tickets</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{ticket.subject}</h1>
        <span className="badge">{ticket.status}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{profile?.display_name ? `${profile.display_name} · ` : ""}{profile?.email ?? ticket.user_id} · {ticket.category} · opened {fmtDateTime(ticket.created_at)}</p>
      <div className="mt-4"><Flash ok={searchParams.ok} error={searchParams.error} /></div>
      <ul className="space-y-3">
        {(messages ?? []).map((m) => (
          <li key={m.id} className={`rounded-ui border p-4 ${m.is_staff ? "border-accent/40 bg-accent/5" : "border-line bg-surface"}`}>
            <p className="text-xs text-muted">{m.is_staff ? "Support team" : "Customer"} · {fmtDateTime(m.created_at)}</p>
            <p className="mt-2 whitespace-pre-line text-sm">{m.body}</p>
          </li>
        ))}
      </ul>
      <form action={replyTicketAdmin} className="card mt-5 space-y-3 p-5">
        <input type="hidden" name="id" value={ticket.id} />
        <label htmlFor="body" className="label">Reply to customer</label>
        <textarea id="body" name="body" required maxLength={4000} rows={4} className="w-full rounded-ui border border-line bg-surface p-3 text-sm" />
        <button className="btn-primary">Send reply</button>
      </form>
      <div className="card mt-5 p-5">
        <h2 className="text-sm font-medium">Change status</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {["open", "pending", "resolved", "closed"].filter((s) => s !== ticket.status).map((s) => (
            <form key={s} action={setTicketStatus}>
              <input type="hidden" name="id" value={ticket.id} /><input type="hidden" name="status" value={s} />
              <button className="btn-outline h-9 px-3 capitalize">{s}</button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
