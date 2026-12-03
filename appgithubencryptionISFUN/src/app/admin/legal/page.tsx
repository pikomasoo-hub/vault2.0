import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Flash } from "@/components/Flash";
import { createDoc, deleteDoc } from "../actions";

export default async function AdminLegal({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  await requireAdmin();
  const { data: docs } = await supabaseServer().from("site_content").select("slug,title,updated_at").like("slug", "doc-%").order("title");
  const core = [["terms", "Terms of service"], ["privacy", "Privacy policy"], ["security", "Security information"], ["legal", "Legal page introduction"]];
  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-3xl font-semibold tracking-tight">Legal documents</h1>
      <p className="mb-5 text-sm text-muted">Edit your main legal pages, or add as many extra documents as you need (refund policy, acceptable use, cookies…). Extra documents are listed on the Legal page.</p>
      <Flash ok={searchParams.ok} error={searchParams.error} />
      <h2 className="mb-2 font-medium">Main pages</h2>
      <ul className="mb-8 divide-y divide-line rounded-ui border border-line">{core.map(([slug, label]) => (
        <li key={slug} className="flex items-center justify-between gap-3 p-4"><span>{label}</span><Link href={`/admin/content/${slug}`} className="h-9 rounded-ui bg-brand px-4 text-sm leading-9 text-bg">Edit</Link></li>))}</ul>
      <h2 className="mb-2 font-medium">Your extra documents</h2>
      {docs?.length ? <ul className="mb-6 divide-y divide-line rounded-ui border border-line">{docs.map((d) => (
        <li key={d.slug} className="flex flex-wrap items-center justify-between gap-3 p-4"><span>{d.title}</span>
          <span className="flex gap-2"><Link href={`/admin/content/${d.slug}`} className="h-9 rounded-ui bg-brand px-4 text-sm leading-9 text-bg">Edit</Link>
            <form action={deleteDoc.bind(null, d.slug)}><button className="h-9 rounded-ui border border-red-500/40 px-3 text-sm text-red-500">Delete</button></form></span></li>))}</ul>
        : <p className="mb-6 rounded-ui border border-dashed border-line p-5 text-sm text-muted">No extra documents yet.</p>}
      <form action={createDoc} className="flex gap-2"><input name="title" required placeholder="New document title" className="h-11 min-w-0 flex-1 rounded-ui border border-line bg-surface px-3" /><button className="h-11 rounded-ui border border-line px-5">Add document</button></form>
      <p className="mt-8 text-sm text-muted">FAQs are edited in the <Link className="underline" href="/admin/content/faq">FAQ editor</Link>.</p>
    </div>
  );
}
