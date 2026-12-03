import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_NAV } from "@/lib/settings-schema";

export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireAdmin();
  return (
    <div className="grid gap-8 py-8 md:grid-cols-[220px_1fr]">
      <aside>
        <p className="mb-3 text-xs uppercase tracking-wide text-muted">Admin · {role}</p>
        <nav aria-label="Admin" className="flex flex-wrap gap-2 text-sm md:flex-col md:flex-nowrap md:gap-0.5">
          {ADMIN_NAV.map(([href, label]) => <Link key={href} href={href} className="rounded-ui border border-line px-3 py-2 text-muted hover:bg-line/50 hover:text-fg md:border-0">{label}</Link>)}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
