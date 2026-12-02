import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Premium" };

export default async function Premium() {
  const { pricing, limits, storage } = await getSettings();
  return (
    <div className="max-w-2xl py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Premium features</h1>
      <p className="mt-2 text-muted">Everything in free, without limits, for a single payment of {pricing.symbol}{pricing.lifetime_price.toLocaleString()}.</p>
      <ul className="mt-8 grid gap-3">{pricing.features.map((f) => <li key={f} className="rounded-ui border border-line p-4">{f}</li>)}</ul>
      <p className="mt-6 text-sm text-muted">Files up to {limits.premium_max_mb} MB · {storage.per_user_gb} GB encrypted storage · kept {storage.default_retention_days} days by default (up to {storage.max_retention_days}).</p>
      <Link href="/premium/checkout" className="mt-8 inline-block h-12 rounded-ui bg-brand px-6 leading-[3rem] text-bg">Get lifetime access</Link>
    </div>
  );
}
