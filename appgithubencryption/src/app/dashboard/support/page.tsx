import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { createTicket } from "../actions";
export const metadata: Metadata = { title: "Support" };

const statusLabel: Record<string, string> = { open: "Open", pending: "Waiting for you", resolved: "Resolved", closed: "Closed" };
export default async function Support({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: tickets } = await sb.from("support_tickets").select("id,subject,category,status,created_at,updated_at").eq("user_id", user!.id).order("updated_at", { ascending: false }).limit(50);
  return (
    <div className="grid max-w-4xl gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <h1 className="mb-6 text-3xl font-semibold tracking-tight">Support tickets</h1>
        <Flash ok={searchParams.ok} error={searchParams.error} />
        {!tickets?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No tickets yet. Open one using the form.</p> : (
          <ul className="divide-y divide-line rounded-ui border border-line bg-surface">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link href={`/dashboard/support/${t.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-line/30">
                  <div className="min-w-0"><p className="truncate font-medium">{t.subject}</p><p className="text-xs text-muted">{t.category} · updated {fmtDateTime(t.updated_at)}</p></div>
                  <span className="badge shrink-0">{statusLabel[t.status] ?? t.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form action={createTicket} className="card h-fit space-y-4 p-5">
        <div><h2 className="font-medium">Open a ticket</h2><p className="mt-1 text-xs text-muted">For payments, files, accounts or anything else. We reply in the ticket.</p></div>
        <div><label htmlFor="subject" className="label">Subject</label><input id="subject" name="subject" required minLength={3} maxLength={140} className="input" /></div>
        <div>
          <label htmlFor="category" className="label">Topic</label>
          <select id="category" name="category" className="input">
            <option value="general">General</option><option value="payment">Payment or premium</option><option value="files">Files and storage</option>
            <option value="security">Security</option><option value="account">Account</option><option value="bug">Bug report</option>
          </select>
        </div>
        <div><label htmlFor="body" className="label">Message</label><textarea id="body" name="body" required minLength={5} maxLength={4000} rows={5} className="w-full rounded-ui border border-line bg-surface p-3 text-sm" /></div>
        <button className="btn-primary w-full">Submit ticket</button>
      </form>
    </div>
  );
}
