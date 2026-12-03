import { notFound } from "next/navigation";
import { ContentPage } from "@/components/ContentPage";
import { getPage } from "@/lib/settings";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  return { title: (await getPage(`doc-${params.slug}`))?.title ?? "Legal" };
}
export default function Doc({ params }: { params: { slug: string } }) {
  if (!/^[a-z0-9-]{2,40}$/.test(params.slug)) notFound();
  return <ContentPage slug={`doc-${params.slug}`} />;
}
