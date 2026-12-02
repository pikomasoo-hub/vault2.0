import { supabaseServer } from "@/lib/supabase/server";
import { addAdmin, removeAdmin, changeOwnPassword } from "../actions";
import { Flash } from "@/components/Flash";

export default async function Account({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [{ data: admins }, { data: users }] = await Promise.all([sb.from("admin_users").select("user_id,role"), sb.from("profiles").select("id,email")]);
  const email = new Map(users?.map((u) => [u.id, u.email]));
  const isOwner = admins?.find((a) => a.user_id === user!.id)?.role === "owner";
  const f = "h-11 w-full rounded-ui border border-line bg-surface px-3";
  return (
    <div className="max-w-xl space-y-10"><div><h1 className="mb-4 text-3xl font-semibold tracking-tight">Admin accounts</h1><Flash ok={searchParams.ok} error={searchParams.error} />
      <ul className="divide-y divide-line rounded-ui border border-line">{admins?.map((a) => <li key={a.user_id} className="flex items-center justify-between p-4"><span>{email.get(a.user_id)} <span className="text-sm text-muted">({a.role})</span></span>
        {isOwner && a.role !== "owner" && <form action={removeAdmin.bind(null, a.user_id)}><button className="text-sm text-red-500 underline">Remove</button></form>}</li>)}</ul></div>
      {isOwner && <form action={addAdmin} className="space-y-3"><h2 className="font-medium">Add an admin</h2><p className="text-sm text-muted">The person must already have a registered account.</p>
        <input name="email" type="email" required placeholder="email@example.com" className={f} />
        <select name="role" className={f}><option value="support">Support (read-only)</option><option value="admin">Admin (edit and verify payments)</option></select><button className="h-11 rounded-ui bg-brand px-5 text-bg">Grant access</button></form>}
      <form action={changeOwnPassword} className="space-y-3"><h2 className="font-medium">Change your password</h2>
        <input name="password" type="password" required minLength={10} placeholder="New password" autoComplete="new-password" className={f} />
        <input name="confirm" type="password" required minLength={10} placeholder="Confirm" autoComplete="new-password" className={f} /><button className="h-11 rounded-ui bg-brand px-5 text-bg">Update password</button></form>
    </div>
  );
}
