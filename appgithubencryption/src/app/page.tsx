import Link from "next/link";
import { getSettings, getPage } from "@/lib/settings";

const features = [
  { title: "Browser-side encryption", body: "Files are encrypted with AES-256-GCM on your device. Your password never leaves your browser." },
  { title: "Zero-knowledge storage", body: "We store only encrypted .yvlt files. We cannot read file contents or recover passwords." },
  { title: "Secure sharing", body: "Create unguessable links with expiry dates. Recipients still need the password you send separately." },
  { title: "File library", body: "Organise encrypted files in folders, search, set retention, and restore from trash." },
  { title: "Manual bank transfer", body: "Lifetime premium is paid once by transfer and unlocked by an admin after verification." },
  { title: "Real human support", body: "Open a support ticket from your dashboard and follow the conversation in one place." },
];

const steps = [
  { n: "01", t: "Pick a file", d: "Choose any file up to your plan limit, or drop it on the page." },
  { n: "02", t: "Encrypt locally", d: "Your browser derives a key from your password and seals the file into .yvlt." },
  { n: "03", t: "Store or share", d: "Download the encrypted file, save it to your private vault, or share a protected link." },
];

export default async function Home() {
  const [{ hero, pricing, limits, company }, faqPage] = await Promise.all([getSettings(), getPage("faq")]);
  let faqs: { q: string; a: string }[] = [];
  try { faqs = JSON.parse(faqPage?.body_md ?? "[]"); } catch { /* empty */ }
  const centered = hero?.layout === "center";
  const businessLabel = pricing?.business_price_label || "Contact us";
  const contactHref = company?.email ? `mailto:${company.email}?subject=YungAdz%20Vault%20Business%20plan` : "/contact";
  return (
    <div className="pb-6">
      {/* Hero */}
      <section className={`relative overflow-hidden py-16 sm:py-24 ${centered ? "text-center" : ""}`}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-72 max-w-3xl rounded-full bg-accent/10 blur-3xl" />
        <div className={`grid items-center gap-12 ${centered ? "" : "lg:grid-cols-[1.1fr_0.9fr]"}`}>
          <div className={centered ? "mx-auto max-w-3xl" : ""}>
            <span className="badge border-accent/40 bg-accent/10 text-accent">Private by design · Encrypted on your device</span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl">{hero?.headline ?? "Your files. Your privacy. Your control."}</h1>
            <p className={`mt-6 text-lg text-muted ${centered ? "mx-auto max-w-2xl" : "max-w-xl"}`}>{hero?.description}</p>
            <div className={`mt-9 flex flex-wrap gap-3 ${centered ? "justify-center" : ""}`}>
              <Link href="/encrypt" className="btn-primary h-12 px-6">{hero?.primary_cta ?? "Encrypt a file"}</Link>
              <Link href="/decrypt" className="btn-outline h-12 px-6">{hero?.secondary_cta ?? "Decrypt a file"}</Link>
            </div>
            <p className="mt-5 text-sm text-muted">{limits?.free_per_day ?? 1} free encryption per day · No account needed · Decryption always free</p>
          </div>
          {!centered && (
            <div className="card relative overflow-hidden p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-line pb-3 text-xs text-muted">
                <span className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" /></span>
                <span>vault.yvlt</span>
              </div>
              <div className="space-y-3 py-5">
                <div className="rounded-ui border border-dashed border-line p-5 text-center">
                  <p className="text-sm font-medium">contract-2026.pdf</p>
                  <p className="mt-1 text-xs text-muted">AES-256-GCM · PBKDF2-SHA256</p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-accent/15 px-2 py-1 text-accent">Encrypted locally</span>
                  <span className="rounded-full border border-line px-2 py-1 text-muted">0 bytes sent unencrypted</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full w-2/3 rounded-full bg-accent" /></div>
                <div className="flex justify-between text-xs text-muted"><span>Sealing file…</span><span>YVLT v1</span></div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Trust strip */}
      <section className="grid gap-3 border-y border-line py-6 text-center text-sm text-muted sm:grid-cols-3">
        <p><span className="font-medium text-fg">AES-256-GCM</span> authenticated encryption</p>
        <p><span className="font-medium text-fg">Zero-knowledge</span> passwords never reach the server</p>
        <p><span className="font-medium text-fg">Server-enforced limits</span> fair free use, no abuse</p>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-20">
        <p className="eyebrow">Why YungAdz Vault</p>
        <h2 className="section-title mt-2">Everything you need to protect and share files</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <article key={f.title} className="card p-6">
              <div className="mb-4 h-9 w-9 rounded-ui bg-accent/10" aria-hidden />
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="card bg-surface/60 p-6 sm:p-10">
        <p className="eyebrow">How it works</p>
        <h2 className="section-title mt-2">Privacy in three steps</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n}>
              <p className="text-sm font-semibold text-accent">{s.n}</p>
              <h3 className="mt-2 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-muted">{s.d}</p>
            </div>
          ))}
        </div>
        <Link href="/encrypt" className="btn-primary mt-8">Try encryption free</Link>
      </section>

      {/* Pricing teaser */}
      <section className="py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">Pricing</p><h2 className="section-title mt-2">Pay once. Keep lifetime access.</h2></div>
          <Link href="/pricing" className="link text-sm">Compare all plans</Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="card p-6">
            <h3 className="font-medium">Free</h3>
            <p className="mt-2 text-3xl font-semibold">{pricing?.symbol ?? "₦"}0</p>
            <ul className="mt-5 space-y-2 text-sm text-muted"><li>{limits?.free_per_day ?? 1} encryption per day</li><li>Files up to {limits?.free_max_mb ?? 100} MB</li><li>Unlimited decryption</li></ul>
            <Link href="/encrypt" className="btn-outline mt-6 w-full">Start free</Link>
          </div>
          <div className="card border-2 border-accent p-6">
            <h3 className="font-medium">Lifetime premium</h3>
            <p className="mt-2 text-3xl font-semibold">{pricing?.symbol ?? "₦"}{pricing?.lifetime_price?.toLocaleString() ?? "999"} <span className="text-sm font-normal text-muted">one-time</span></p>
            <ul className="mt-5 space-y-2 text-sm">{(pricing?.features ?? []).slice(0, 4).map((f) => <li key={f}>✓ {f}</li>)}</ul>
            <Link href="/premium/checkout" className="btn-primary mt-6 w-full">Get lifetime access</Link>
          </div>
          <div className="card p-6">
            <h3 className="font-medium">Business</h3>
            <p className="mt-2 text-3xl font-semibold">{businessLabel}</p>
            <ul className="mt-5 space-y-2 text-sm text-muted">{(pricing?.business_features ?? []).slice(0, 4).map((f) => <li key={f}>✓ {f}</li>)}</ul>
            <a href={contactHref} className="btn-outline mt-6 w-full">{pricing?.business_cta_label ?? "Contact sales"}</a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="grid gap-8 border-t border-line pt-16 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="eyebrow">FAQ</p><h2 className="section-title mt-2">Common questions</h2><Link href="/faq" className="link mt-4 inline-block text-sm">See all answers</Link></div>
          <div className="divide-y divide-line rounded-ui border border-line">
            {faqs.slice(0, 5).map((f) => (
              <details key={f.q} className="group p-5">
                <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="mt-16 rounded-ui border border-line bg-accent/10 p-8 text-center sm:p-12">
        <h2 className="section-title">Your files stay yours</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">Encrypt a file in seconds. No install needed on the web, and an Android app is available for on-the-go access.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/encrypt" className="btn-primary h-12 px-6">Encrypt a file</Link>
          <Link href="/download" className="btn-outline h-12 px-6">Get the Android app</Link>
        </div>
      </section>
    </div>
  );
}
