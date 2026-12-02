import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { PaymentForm } from "@/components/PaymentForm";
export const metadata: Metadata = { title: "Checkout" };

export default async function Checkout() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/premium/checkout");
  const [{ pricing }, { data: acct }, { data: prem }, { data: pending }] = await Promise.all([
    getSettings(), sb.rpc("get_payment_account"),
    sb.from("premium_access").select("id").eq("user_id", user.id).is("revoked_at", null).maybeSingle(),
    sb.from("payment_submissions").select("id").eq("user_id", user.id).eq("status", "pending").limit(1),
  ]);
  if (prem) return <div className="py-16"><h1 className="text-3xl font-semibold">You already have lifetime premium.</h1><Link href="/dashboard" className="mt-4 inline-block underline">Go to your dashboard</Link></div>;
  return (
    <div className="max-w-xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Lifetime premium checkout</h1>
      <p className="mt-2 text-muted">One-time payment of {pricing.symbol}{pricing.lifetime_price.toLocaleString()} by bank transfer. Premium unlocks after we verify your payment.</p>
      <section className="mt-8 rounded-ui border border-line bg-surface p-5">
        <h2 className="font-medium">1. Make the transfer</h2>
        {acct ? (
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted">Account name</dt><dd>{acct.account_name}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Account number</dt><dd className="font-mono">{acct.account_number}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Bank</dt><dd>{acct.bank}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Amount</dt><dd>{pricing.symbol}{pricing.lifetime_price.toLocaleString()}</dd></div>
          </dl>
        ) : <p className="mt-3 text-sm text-muted">Payment details are unavailable right now. Please contact us.</p>}
        {acct?.instructions && <p className="mt-4 text-sm text-muted">{acct.instructions}</p>}
      </section>
      <section className="mt-6">
        <h2 className="mb-3 font-medium">2. Tell us about it</h2>
        {pending && pending.length > 0 && <p className="mb-4 rounded-ui border border-line p-3 text-sm">You already have a payment awaiting verification. <Link href="/dashboard/payments" className="underline">View status</Link></p>}
        <PaymentForm email={user.email ?? ""} price={pricing.lifetime_price} userId={user.id} />
      </section>
    </div>
  );
}
