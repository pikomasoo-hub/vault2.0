import Link from "next/link";
import { notFound } from "next/navigation";
import { getPage, getDocs } from "@/lib/settings";
import { Markdown } from "@/components/Markdown";
export async function generateMetadata() { return { title: (await getPage("legal"))?.title ?? "Legal" }; }

export default async function Legal() {
  const [page, docs] = await Promise.all([getPage("legal"), getDocs()]);
  if (!page) notFound();
  return (
    <article className="max-w-2xl py-12">
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <Markdown source={page.body_md} />
      {docs.length > 0 && <ul className="mt-8 divide-y divide-line rounded-ui border border-line">{docs.map((d) => <li key={d.slug}><Link className="block p-4 hover:bg-line/40" href={`/legal/${d.slug.slice(4)}`}>{d.title}</Link></li>)}</ul>}
    </article>
  );
}
