import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Premium" };
export default async function Premium() {
  const { pricing, limits, storage, company } = await getSettings();
  const contactHref = company?.email ? `mailto:${company.email}?subject=YungAdz%20Vault%20Business%20plan` : "/contact";
  return (
    <div className="max-w-3xl py-14">
      <p className="eyebrow">Premium</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Premium features</h1>
      <p className="mt-2 text-muted">Everything in free, without limits, for a single payment of {pricing.symbol}{pricing.lifetime_price.toLocaleString()}.</p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">{pricing.features.map((f) => <li key={f} className="card p-4">{f}</li>)}</ul>
      <p className="mt-6 text-sm text-muted">Files up to {limits.premium_max_mb} MB · {storage.per_user_gb} GB encrypted storage · kept {storage.default_retention_days} days by default (up to {storage.max_retention_days}).</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/premium/checkout" className="btn-primary h-12 px-6">Get lifetime access</Link>
        <a href={contactHref} className="btn-outline h-12 px-6">{pricing.business_cta_label || "Contact sales"} for Business</a>
      </div>
    </div>
  );
}
