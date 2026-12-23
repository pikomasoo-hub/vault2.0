import type { Metadata } from "next";
import "./globals.css";
import { getSettings, getPublishedThemeCss } from "@/lib/settings";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.company?.name ?? "YungAdz Vault"} - Private file encryption`, template: `%s | ${s.company?.name ?? "YungAdz Vault"}` },
    description: s.hero?.description,
    icons: s.company?.favicon_url ? { icon: s.company.favicon_url } : undefined,
  };
}

// Applies saved theme choice before paint to avoid a flash.
const themeInit = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [css, s] = await Promise.all([getPublishedThemeCss(), getSettings()]);
  const a = s.announcement;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        {/* CSS is generated from a zod-validated whitelist (hex colors, ints, fixed font keys) */}
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body className="flex min-h-screen flex-col">
        {a?.enabled && a.text && <div role="status" className="bg-accent/15 px-4 py-2 text-center text-sm">{a.text}</div>}
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
