import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

const NAV: [string, string][] = [
  ["/dashboard", "Overview"],
  ["/dashboard/files", "My files"],
  ["/dashboard/notifications", "Notifications"],
  ["/dashboard/payments", "Payments"],
  ["/dashboard/support", "Support"],
  ["/dashboard/profile", "Profile & security"],
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const sb = supabaseServer();
  const [{ data: profile }, { data: prem }, { data: admin }, { count: unread }] = await Promise.all([
    sb.from("profiles").select("display_name,username").eq("id", user.id).maybeSingle(),
    sb.from("premium_access").select("id").eq("user_id", user.id).is("revoked_at", null).maybeSingle(),
    sb.from("admin_users").select("role").eq("user_id", user.id).maybeSingle(),
    sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  const name = profile?.display_name || profile?.username || user.email;
  return (
    <div className="grid gap-8 py-8 md:grid-cols-[230px_1fr]">
      <aside>
        <div className="mb-5 rounded-ui border border-line bg-surface p-4">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <p className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs ${prem ? "bg-accent/15 text-accent" : "badge"}`}>{prem ? "Lifetime premium" : "Free plan"}</p>
        </div>
        <nav aria-label="Dashboard" className="flex gap-2 overflow-x-auto pb-2 text-sm md:flex-col md:gap-0.5 md:overflow-visible">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="flex shrink-0 items-center justify-between rounded-ui px-3 py-2 text-muted hover:bg-line/50 hover:text-fg">
              <span>{label}</span>
              {href === "/dashboard/notifications" && (unread ?? 0) > 0 && <span className="ml-2 rounded-full bg-accent px-1.5 text-xs text-bg">{unread}</span>}
            </Link>
          ))}
          {admin && <Link href="/admin" className="shrink-0 rounded-ui px-3 py-2 text-accent hover:bg-line/50">Admin dashboard →</Link>}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
