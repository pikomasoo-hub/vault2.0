import Link from "next/link";
import { getSettings } from "@/lib/settings";

export async function Footer() {
  const s = await getSettings();
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-10 text-sm text-muted sm:flex-row sm:justify-between">
        <p>{s.navigation?.footer_text}</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-5">
          {s.navigation?.footer.map((l) => <Link key={l.href} href={l.href} className="hover:text-fg">{l.label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
