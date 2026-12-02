import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/format";
export const metadata: Metadata = { title: "Payments" };

const label: Record<string, string> = { pending: "Awaiting verification", approved: "Approved", rejected: "Rejected" };
export default async function Payments() {
  const { data } = await supabaseServer().from("payment_submissions").select("id,reference,amount_paid,paid_on,status,rejection_reason,created_at").order("created_at", { ascending: false });
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Payment history</h1>
      {!data?.length ? <div className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No payments yet. <Link href="/premium/checkout" className="underline">Get lifetime access</Link></div> : (
        <ul className="divide-y divide-line rounded-ui border border-line">
          {data.map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex justify-between gap-4"><span className="font-mono text-sm">{p.reference}</span><span className="text-sm">{label[p.status]}</span></div>
              <p className="text-sm text-muted">₦{Number(p.amount_paid).toLocaleString()} · paid {fmtDate(p.paid_on)}</p>
              {p.status === "rejected" && p.rejection_reason && <p className="mt-1 text-sm">Reason: {p.rejection_reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
