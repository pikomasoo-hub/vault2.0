import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { ThemeToggle } from "./ThemeToggle";
import { supabaseServer } from "@/lib/supabase/server";

export async function Header() {
  const [s, { data: { session } }] = await Promise.all([getSettings(), supabaseServer().auth.getSession()]);
  const user = session?.user ?? null;
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">{s.company?.logo_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.company.logo_url} alt="" className="h-7 w-7 rounded-md object-cover" />}{s.company?.name}</Link>
        <nav aria-label="Main" className="hidden gap-6 text-sm text-muted md:flex">
          {s.navigation?.header.map((l) => <Link key={l.href} href={l.href} className="hover:text-fg">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <>
              <Link href="/dashboard" className="h-10 rounded-ui bg-brand px-4 text-sm leading-10 text-bg">Dashboard</Link>
              <form action="/auth/signout" method="post"><button className="h-10 rounded-ui border border-line px-3 text-sm text-muted hover:text-fg">Sign out</button></form>
            </>
          ) : <Link href="/login" className="h-10 rounded-ui bg-brand px-4 text-sm leading-10 text-bg">Sign in</Link>}
        </div>
      </div>
      <nav aria-label="Mobile" className="flex gap-5 overflow-x-auto border-t border-line px-4 py-2 text-sm text-muted md:hidden">
        {s.navigation?.header.map((l) => <Link key={l.href} href={l.href} className="shrink-0">{l.label}</Link>)}
      </nav>
    </header>
  );
}
