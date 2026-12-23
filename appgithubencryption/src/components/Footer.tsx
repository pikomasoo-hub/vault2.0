import Link from "next/link";
import { getSettings } from "@/lib/settings";

export async function Footer() {
  const s = await getSettings();
  return (
    <footer className="mt-24 border-t border-line bg-surface/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-sm sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2 font-semibold text-fg">
            {s.company?.logo_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.company.logo_url} alt="" className="h-7 w-7 rounded-ui object-cover" />}
            {s.company?.name ?? "YungAdz Vault"}
          </p>
          <p className="mt-2 max-w-xs text-muted">{s.navigation?.footer_text || "Private file encryption and encrypted cloud storage, built in your browser."}</p>
          {s.company?.email && <p className="mt-3 text-muted"><a className="link" href={`mailto:${s.company.email}`}>{s.company.email}</a></p>}
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Product</p>
          <ul className="space-y-2 text-muted">
            <li><Link href="/encrypt" className="hover:text-fg">Encrypt a file</Link></li>
            <li><Link href="/decrypt" className="hover:text-fg">Decrypt a file</Link></li>
            <li><Link href="/pricing" className="hover:text-fg">Pricing</Link></li>
            <li><Link href="/download" className="hover:text-fg">Android app</Link></li>
            <li><Link href="/dashboard/support" className="hover:text-fg">Support</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Company</p>
          <ul className="space-y-2 text-muted">
            {(s.navigation?.footer ?? []).map((l) => <li key={l.href}><Link href={l.href} className="hover:text-fg">{l.label}</Link></li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">
        © {new Date().getFullYear()} {s.company?.name ?? "YungAdz Agency"}. Files are encrypted on your device before upload.
      </div>
    </footer>
  );
}
