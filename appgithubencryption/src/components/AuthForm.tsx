import Link from "next/link";

const field = "input h-12";
export function AuthForm({ title, subtitle, action, fields, submit, error, notice, next, footer }: {
  title: string; subtitle?: string; action: (fd: FormData) => Promise<void>; submit: string; error?: string; notice?: string; next?: string;
  fields: { name: string; label: string; type?: string; autoComplete?: string }[];
  footer?: { text: string; href: string; label: string }[];
}) {
  return (
    <div className="mx-auto max-w-md py-14">
      <div className="card p-7 shadow-sm sm:p-9">
        <p className="eyebrow">YungAdz Vault</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
        {notice && <p role="status" className="mt-4 rounded-ui border border-accent/40 bg-accent/10 p-3 text-sm">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
        <form action={action} className="mt-6 space-y-4">
          {next && <input type="hidden" name="next" value={next} />}
          {fields.map((f) => (
            <div key={f.name} className="space-y-1">
              <label htmlFor={f.name} className="label">{f.label}</label>
              <input id={f.name} name={f.name} type={f.type ?? "text"} required autoComplete={f.autoComplete} className={field} />
            </div>
          ))}
          <button className="btn-primary h-12 w-full">{submit}</button>
        </form>
        <div className="mt-6 space-y-1 text-sm text-muted">
          {footer?.map((f) => <p key={f.href}>{f.text} <Link href={f.href} className="link text-fg">{f.label}</Link></p>)}
        </div>
      </div>
    </div>
  );
}
