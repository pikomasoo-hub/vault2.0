import { notFound } from "next/navigation";
import { getPage } from "@/lib/settings";
import { Markdown } from "./Markdown";

export async function ContentPage({ slug }: { slug: string }) {
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <article className="max-w-2xl py-12">
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <Markdown source={page.body_md} />
    </article>
  );
}
