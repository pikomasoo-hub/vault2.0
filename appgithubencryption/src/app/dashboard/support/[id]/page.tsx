import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { replyTicket } from "../../actions";
export const metadata: Metadata = { title: "Support ticket" };
export const dynamic = "force-dynamic";

const statusLabel: Record<string, string> = { open: "Open", pending: "Waiting for you", resolved: "Resolved", closed: "Closed" };
export default async function Ticket({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; error?: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const sb = supabaseServer();
  const { data: ticket } = await sb.from("support_tickets").select("id,subject,category,status,created_at").eq("id", params.id).maybeSingle();
  if (!ticket) notFound();
  const { data: messages } = await sb.from("support_messages").select("id,author_id,body,is_staff,created_at").eq("ticket_id", params.id).order("created_at");
  const { data: { user } } = await sb.auth.getUser();
  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/support" className="link text-sm">← All tickets</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{ticket.subject}</h1>
        <span className="badge">{statusLabel[ticket.status] ?? ticket.status}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{ticket.category} · opened {fmtDateTime(ticket.created_at)}</p>
      <div className="mt-5"><Flash ok={searchParams.ok} error={searchParams.error} /></div>
      <ul className="space-y-3">
        {(messages ?? []).map((m) => (
          <li key={m.id} className={`rounded-ui border p-4 ${m.is_staff ? "border-accent/40 bg-accent/5" : "border-line bg-surface"}`}>
            <p className="text-xs text-muted">{m.is_staff ? "Support team" : m.author_id === user?.id ? "You" : "User"} · {fmtDateTime(m.created_at)}</p>
            <p className="mt-2 whitespace-pre-line text-sm">{m.body}</p>
          </li>
        ))}
      </ul>
      {ticket.status === "closed" ? <p className="mt-5 rounded-ui border border-line p-4 text-sm text-muted">This ticket is closed. Open a new ticket if you need more help.</p> : (
        <form action={replyTicket} className="card mt-5 space-y-3 p-5">
          <input type="hidden" name="id" value={ticket.id} />
          <label htmlFor="body" className="label">Reply</label>
          <textarea id="body" name="body" required maxLength={4000} rows={4} className="w-full rounded-ui border border-line bg-surface p-3 text-sm" />
          <button className="btn-primary">Send reply</button>
        </form>
      )}
    </div>
  );
}
