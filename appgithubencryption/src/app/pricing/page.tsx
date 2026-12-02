import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Pricing" };

export default async function Pricing() {
  const { pricing, limits } = await getSettings();
  return (
    <div className="py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Simple pricing</h1>
      <p className="mt-2 text-muted">Pay once. Keep it forever. No subscription, no automatic charges.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <section className="rounded-ui border border-line p-6">
          <h2 className="font-medium">Free</h2>
          <p className="mt-2 text-3xl font-semibold">{pricing.symbol}0</p>
          <ul className="mt-5 space-y-2 text-sm text-muted">
            <li>{limits.free_per_day} encryption per day</li><li>Files up to {limits.free_max_mb} MB</li><li>Unlimited decryption</li><li>No account needed</li>
          </ul>
          <Link href="/encrypt" className="mt-6 block h-11 rounded-ui border border-line text-center leading-[2.75rem]">Try it free</Link>
        </section>
        <section className="rounded-ui border-2 border-accent bg-surface p-6">
          <h2 className="font-medium">Lifetime premium</h2>
          <p className="mt-2 text-3xl font-semibold">{pricing.symbol}{pricing.lifetime_price.toLocaleString()} <span className="text-sm font-normal text-muted">one-time</span></p>
          <ul className="mt-5 space-y-2 text-sm">{pricing.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
          <Link href="/premium/checkout" className="mt-6 block h-11 rounded-ui bg-brand text-center leading-[2.75rem] text-bg">Get lifetime access</Link>
        </section>
      </div>
    </div>
  );
}
