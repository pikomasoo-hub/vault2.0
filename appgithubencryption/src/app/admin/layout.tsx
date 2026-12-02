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
        <nav aria-label="Admin" className="flex gap-2 overflow-x-auto pb-2 text-sm md:flex-col md:gap-0.5 md:overflow-visible">
          {ADMIN_NAV.map(([href, label]) => <Link key={href} href={href} className="shrink-0 rounded-ui px-3 py-2 text-muted hover:bg-line/50 hover:text-fg">{label}</Link>)}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
