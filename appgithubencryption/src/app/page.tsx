import Link from "next/link";
import { getSettings } from "@/lib/settings";

export default async function Home() {
  const { hero } = await getSettings();
  return (
    <section className={`py-20 sm:py-32 ${hero?.layout === "center" ? "text-center" : ""}`}>
      <h1 className={`max-w-2xl ${hero?.layout === "center" ? "mx-auto" : ""}  text-4xl font-semibold tracking-tight sm:text-6xl`}>{hero?.headline}</h1>
      <p className={`mt-6 max-w-xl text-lg text-muted ${hero?.layout === "center" ? "mx-auto" : ""}`}>{hero?.description}</p>
      <div className={`mt-10 flex flex-wrap gap-3 ${hero?.layout === "center" ? "justify-center" : ""}`}>
        <Link href="/encrypt" className="h-12 rounded-ui bg-brand px-6 leading-[3rem] text-bg">{hero?.primary_cta}</Link>
        <Link href="/decrypt" className="h-12 rounded-ui border border-line px-6 leading-[3rem]">{hero?.secondary_cta}</Link>
      </div>
      <ul className="mt-16 grid gap-3 text-sm text-muted sm:grid-cols-3">
        <li className="rounded-ui border border-line p-4">Encrypted in your browser with AES-256-GCM</li>
        <li className="rounded-ui border border-line p-4">We never see your file or your password</li>
        <li className="rounded-ui border border-line p-4">Free daily encryption, no sign-up needed</li>
      </ul>
    </section>
  );
}
