import Link from "next/link";

const field = "h-12 w-full rounded-ui border border-line bg-surface px-4";
export function AuthForm({ title, action, fields, submit, error, notice, next, footer }: {
  title: string; action: (fd: FormData) => Promise<void>; submit: string; error?: string; notice?: string; next?: string;
  fields: { name: string; label: string; type?: string; autoComplete?: string }[];
  footer?: { text: string; href: string; label: string }[];
}) {
  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {notice && <p role="status" className="mt-4 rounded-ui border border-line bg-accent/10 p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
      <form action={action} className="mt-6 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        {fields.map((f) => (
          <div key={f.name} className="space-y-1">
            <label htmlFor={f.name} className="text-sm font-medium">{f.label}</label>
            <input id={f.name} name={f.name} type={f.type ?? "text"} required autoComplete={f.autoComplete} className={field} />
          </div>
        ))}
        <button className="h-12 w-full rounded-ui bg-brand text-bg">{submit}</button>
      </form>
      <div className="mt-6 space-y-1 text-sm text-muted">
        {footer?.map((f) => <p key={f.href}>{f.text} <Link href={f.href} className="underline">{f.label}</Link></p>)}
      </div>
    </div>
  );
}
