import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { ThemeToggle } from "./ThemeToggle";
import { supabaseServer } from "@/lib/supabase/server";

export async function Header() {
  const sb = supabaseServer();
  const [s, { data: { user } }] = await Promise.all([getSettings(), sb.auth.getUser()]);
  let unread = 0;
  if (user) {
    const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null);
    unread = count ?? 0;
  }
  const nav = s.navigation?.header ?? [];
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          {s.company?.logo_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.company.logo_url} alt="" className="h-8 w-8 rounded-ui object-cover" />}
          <span>{s.company?.name ?? "YungAdz Vault"}</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-muted md:flex">
          {nav.map((l) => <Link key={l.href} href={l.href} className="transition-colors hover:text-fg">{l.label}</Link>)}
          <Link href="/download" className="transition-colors hover:text-fg">Android app</Link>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <>
              <Link href="/dashboard/notifications" className="relative hidden h-10 items-center rounded-ui border border-line px-3 text-sm text-muted hover:text-fg sm:inline-flex" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                Notifications
                {unread > 0 && <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-medium text-bg">{unread > 99 ? "99+" : unread}</span>}
              </Link>
              <Link href="/dashboard" className="btn-primary h-10 px-4">Dashboard</Link>
              <form action="/auth/signout" method="post" className="hidden sm:block"><button className="btn-outline h-10 px-3 text-muted">Sign out</button></form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost hidden h-10 px-3 sm:inline-flex">Sign in</Link>
              <Link href="/register" className="btn-primary h-10 px-4">Get started</Link>
            </>
          )}
        </div>
      </div>
      <nav aria-label="Mobile" className="flex gap-5 overflow-x-auto border-t border-line px-4 py-2 text-sm text-muted md:hidden">
        {nav.map((l) => <Link key={l.href} href={l.href} className="shrink-0 hover:text-fg">{l.label}</Link>)}
        <Link href="/download" className="shrink-0 hover:text-fg">Android app</Link>
      </nav>
    </header>
  );
}
