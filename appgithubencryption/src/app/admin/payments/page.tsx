import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime, fmtDate } from "@/lib/format";
import { approvePayment, rejectPayment, addPaymentNote } from "../actions";
import { Flash } from "@/components/Flash";

export default async function AdminPayments({ searchParams }: { searchParams: { ok?: string; error?: string; status?: string } }) {
  const sb = supabaseServer();
  const status = ["pending", "approved", "rejected"].includes(searchParams.status ?? "") ? searchParams.status! : "pending";
  const { data: rows } = await sb.from("payment_submissions").select("*").eq("status", status).order("created_at", { ascending: false }).limit(100);
  const ids = (rows ?? []).map((r) => r.id);
  const { data: events } = ids.length ? await sb.from("payment_events").select("*").in("payment_id", ids).order("created_at") : { data: [] };
  const receipts: Record<string, string> = {};
  for (const r of rows ?? []) if (r.receipt_path) { const { data } = await sb.storage.from("receipts").createSignedUrl(r.receipt_path, 300); if (data) receipts[r.id] = data.signedUrl; }
  const box = "min-h-10 w-full rounded-ui border border-line bg-surface px-3 text-sm";
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">Payments</h1>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      <div className="mb-6 flex gap-2 text-sm">{["pending", "approved", "rejected"].map((s) => <a key={s} href={`?status=${s}`} className={`rounded-ui border px-4 py-2 capitalize ${s === status ? "border-accent bg-accent/10" : "border-line"}`}>{s}</a>)}</div>
      {!rows?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No {status} payments.</p> : (
        <ul className="space-y-4">{rows.map((p) => (
          <li key={p.id} className="rounded-ui border border-line p-4">
            <div className="flex flex-wrap justify-between gap-2"><span className="font-mono">{p.reference}</span><span className="font-medium">₦{Number(p.amount_paid).toLocaleString()}</span></div>
            <p className="text-sm text-muted">{p.email} · paid {fmtDate(p.paid_on)} · submitted {fmtDateTime(p.created_at)}</p>
            {receipts[p.id] ? <a href={receipts[p.id]} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm underline">View receipt</a> : <p className="mt-1 text-sm text-muted">No receipt uploaded</p>}
            {p.internal_note && <p className="mt-2 text-sm">Note: {p.internal_note}</p>}
            {p.status === "rejected" && <p className="mt-2 text-sm">Rejected: {p.rejection_reason}</p>}
            {p.status !== "pending" && <p className="mt-1 text-xs text-muted">Reviewed {fmtDateTime(p.reviewed_at)} by admin {p.reviewed_by?.slice(0, 8)}</p>}
            {events?.filter((e) => e.payment_id === p.id).length ? <ul className="mt-2 text-xs text-muted">{events.filter((e) => e.payment_id === p.id).map((e) => <li key={e.id}>{fmtDateTime(e.created_at)} · {e.action}{e.note ? ` · ${e.note}` : ""}</li>)}</ul> : null}
            {p.status === "pending" && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <form action={approvePayment.bind(null, p.id)} className="space-y-2"><input name="note" placeholder="Internal note (optional)" className={box} /><button className="h-10 w-full rounded-ui bg-accent text-sm text-bg">Approve and activate premium</button></form>
                <form action={rejectPayment.bind(null, p.id)} className="space-y-2"><input name="reason" required placeholder="Reason shown to the user" className={box} /><button className="h-10 w-full rounded-ui border border-red-500/50 text-sm text-red-500">Reject</button></form>
                <form action={addPaymentNote.bind(null, p.id)} className="flex gap-2 md:col-span-2"><input name="note" placeholder="Add internal note" className={box} /><button className="h-10 rounded-ui border border-line px-4 text-sm">Save note</button></form>
              </div>
            )}
          </li>))}
        </ul>)}
    </div>
  );
}
