import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Contact" };

export default async function Contact() {
  const { company } = await getSettings();
  return (
    <div className="max-w-xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Contact</h1>
      <p className="mt-2 text-muted">Questions about payments, premium access or your account? Reach {company?.name} directly.</p>
      <dl className="mt-8 space-y-4">
        <div className="rounded-ui border border-line p-4"><dt className="text-sm text-muted">Email</dt><dd><a className="underline" href={`mailto:${company?.email}`}>{company?.email}</a></dd></div>
        <div className="rounded-ui border border-line p-4"><dt className="text-sm text-muted">Phone</dt><dd><a className="underline" href={`tel:${company?.phone}`}>{company?.phone}</a></dd></div>
        <div className="rounded-ui border border-line p-4"><dt className="text-sm text-muted">Owner</dt><dd>{company?.owner}</dd></div>
      </dl>
    </div>
  );
}
