import type { Metadata } from "next";
import { getPage } from "@/lib/settings";
export const metadata: Metadata = { title: "FAQ" };

export default async function FAQ() {
  const page = await getPage("faq");
  let items: { q: string; a: string }[] = [];
  try { const j = JSON.parse(page?.body_md ?? "[]"); if (Array.isArray(j)) items = j.filter((x) => typeof x?.q === "string" && typeof x?.a === "string"); } catch {}
  return (
    <div className="max-w-2xl py-12">
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">{page?.title ?? "FAQ"}</h1>
      {items.length === 0 ? <p className="text-muted">No questions yet.</p> : items.map((it, i) => (
        <details key={i} className="group border-b border-line py-4">
          <summary className="cursor-pointer list-none font-medium">{it.q}</summary>
          <p className="mt-2 text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  );
}
