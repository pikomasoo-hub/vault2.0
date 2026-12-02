"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function PaymentForm({ email, price, userId }: { email: string; price: number; userId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    const fd = new FormData(e.currentTarget);
    const receipt = fd.get("receipt") as File | null;
    if (receipt && receipt.size > 0) {
      if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(receipt.type)) return setError("Receipt must be a PNG, JPG, WebP or PDF.");
      if (receipt.size > 5 * 1024 * 1024) return setError("Receipt must be under 5 MB.");
    }
    const amount = Number(fd.get("amount"));
    if (!(amount > 0)) return setError("Enter the amount you paid.");
    setBusy(true);
    try {
      const sb = supabaseBrowser();
      let path: string | null = null;
      if (receipt && receipt.size > 0) {
        const ext = receipt.type === "application/pdf" ? "pdf" : receipt.type.split("/")[1];
        path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("receipts").upload(path, receipt, { contentType: receipt.type });
        if (up.error) throw new Error("Receipt upload failed. Try a smaller file.");
      }
      const { error } = await sb.rpc("submit_payment", {
        p_email: String(fd.get("email")), p_reference: String(fd.get("reference")), p_amount: amount,
        p_paid_on: String(fd.get("paid_on")), p_receipt: path,
      });
      if (error) throw new Error(/uq_payment_reference|duplicate/i.test(error.message) ? "That reference was already submitted." : error.message);
      setDone(true);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  if (done) return <p role="status" className="rounded-ui border border-line bg-accent/10 p-5 text-lg">Your payment is awaiting verification.</p>;
  const f = "h-12 w-full rounded-ui border border-line bg-surface px-4";
  return (
    <form onSubmit={submit} className="space-y-4">
      <div><label htmlFor="email" className="text-sm font-medium">Your email</label><input id="email" name="email" type="email" required defaultValue={email} className={f} /></div>
      <div><label htmlFor="reference" className="text-sm font-medium">Payment reference / transaction ID</label><input id="reference" name="reference" required minLength={4} maxLength={100} className={f} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="amount" className="text-sm font-medium">Amount paid</label><input id="amount" name="amount" type="number" step="0.01" min="1" required defaultValue={price} className={f} /></div>
        <div><label htmlFor="paid_on" className="text-sm font-medium">Date of payment</label><input id="paid_on" name="paid_on" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className={f} /></div>
      </div>
      <div><label htmlFor="receipt" className="text-sm font-medium">Receipt (optional)</label><input id="receipt" name="receipt" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="mt-1 block w-full text-sm" /></div>
      {error && <p role="alert" className="rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
      <button disabled={busy} className="h-12 w-full rounded-ui bg-brand text-bg disabled:opacity-50">{busy ? "Submitting…" : "Submit payment for verification"}</button>
    </form>
  );
}
