import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Pricing" };
export default async function Pricing() {
  const { pricing, limits, storage, company } = await getSettings();
  const businessLabel = pricing.business_price_label || "Contact us";
  const contactHref = company?.email ? `mailto:${company.email}?subject=YungAdz%20Vault%20Business%20plan` : "/contact";
  return (
    <div className="py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Pricing</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Simple pricing</h1>
        <p className="mt-3 text-muted">Pay once. Keep it forever. No subscription, no automatic charges.</p>
      </div>
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        <section className="card p-6">
          <h2 className="font-medium">Free</h2>
          <p className="mt-2 text-3xl font-semibold">{pricing.symbol}0</p>
          <p className="mt-1 text-sm text-muted">For quick, private encryption</p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            <li>✓ {limits.free_per_day} encryption per day</li>
            <li>✓ Files up to {limits.free_max_mb} MB</li>
            <li>✓ Unlimited decryption</li>
            <li>✓ No account needed</li>
          </ul>
          <Link href="/encrypt" className="btn-outline mt-7 w-full">Try it free</Link>
        </section>
        <section className="card border-2 border-accent p-6">
          <div className="flex items-center justify-between"><h2 className="font-medium">Lifetime premium</h2><span className="badge border-accent/40 bg-accent/10 text-accent">Best value</span></div>
          <p className="mt-2 text-3xl font-semibold">{pricing.symbol}{pricing.lifetime_price.toLocaleString()} <span className="text-sm font-normal text-muted">one-time</span></p>
          <p className="mt-1 text-sm text-muted">Verified bank transfer, unlocked by admin</p>
          <ul className="mt-6 space-y-2 text-sm">{pricing.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
          <p className="mt-4 text-xs text-muted">{limits.premium_max_mb} MB max file size · {storage.per_user_gb} GB storage · {storage.default_retention_days} days default retention</p>
          <Link href="/premium/checkout" className="btn-primary mt-7 w-full">Get lifetime access</Link>
        </section>
        <section className="card p-6">
          <h2 className="font-medium">Business</h2>
          <p className="mt-2 text-3xl font-semibold">{businessLabel}</p>
          <p className="mt-1 text-sm text-muted">For teams and organisations</p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            {(pricing.business_features?.length ? pricing.business_features : ["Team access", "Shared encrypted storage", "Priority support"]).map((f) => <li key={f}>✓ {f}</li>)}
          </ul>
          <a href={contactHref} className="btn-outline mt-7 w-full">{pricing.business_cta_label || "Contact sales"}</a>
        </section>
      </div>
      <p className="mt-8 text-sm text-muted">Questions about a plan? <Link href="/contact" className="link">Contact us</Link> or open a support ticket from your dashboard.</p>
    </div>
  );
}
