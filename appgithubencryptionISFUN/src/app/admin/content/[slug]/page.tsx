import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { CONTENT_SLUGS } from "@/lib/settings-schema";
import { FaqEditor } from "@/components/FaqEditor";
import { Flash } from "@/components/Flash";
import { saveContent } from "../../actions";
import Link from "next/link";

export default async function ContentEditor({ params, searchParams }: { params: { slug: string }; searchParams: { ok?: string; error?: string } }) {
  await requireAdmin();
  const isDoc = /^doc-[a-z0-9-]{2,40}$/.test(params.slug);
  const known = CONTENT_SLUGS.find((c) => c.slug === params.slug);
  if (!known && !isDoc) notFound();
  const { data } = await supabaseServer().from("site_content").select("title,body_md").eq("slug", params.slug).maybeSingle();
  if (isDoc && !data) notFound();
  const meta = known ?? { slug: params.slug, label: data!.title };
  const publicPath = isDoc ? `/legal/${params.slug.slice(4)}` : `/${params.slug}`;
  let faq: { q: string; a: string }[] = []; if (params.slug === "faq") { try { faq = JSON.parse(data?.body_md ?? "[]"); } catch {} }
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">{meta.label}</h1>
      <p className="mb-4 mt-1 text-sm text-muted">Live at <Link className="underline" href={publicPath}>{publicPath}</Link>. {params.slug !== "faq" && "Use ## for headings, - for bullet lists, **bold** and [text](https://…) for links. Raw HTML is not allowed."}</p>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      <form action={saveContent.bind(null, params.slug)} className="space-y-4">
        <div><label htmlFor="title" className="text-sm font-medium">Page title</label><input id="title" name="title" required defaultValue={data?.title ?? meta.label} className="h-11 w-full rounded-ui border border-line bg-surface px-3" /></div>
        {params.slug === "faq" ? <FaqEditor initial={faq} /> : <div><label htmlFor="body" className="text-sm font-medium">Content</label><textarea id="body" name="body" rows={22} defaultValue={data?.body_md ?? ""} className="w-full rounded-ui border border-line bg-surface p-3 font-mono text-sm" /></div>}
        <button className="h-12 rounded-ui bg-brand px-8 text-bg">Save page</button>
      </form>
      <nav className="mt-8 flex flex-wrap gap-3 text-sm"><Link href="/admin/legal" className="text-muted">All legal documents</Link>{CONTENT_SLUGS.map((c) => <Link key={c.slug} href={`/admin/content/${c.slug}`} className={c.slug === params.slug ? "font-medium underline" : "text-muted"}>{c.label}</Link>)}</nav>
    </div>
  );
}
