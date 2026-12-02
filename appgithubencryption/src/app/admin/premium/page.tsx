import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { setPremiumRevoked } from "../actions";
import { Flash } from "@/components/Flash";

export default async function AdminPremium({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [{ data: prem }, { data: users }, { data: me }] = await Promise.all([
    sb.from("premium_access").select("*").order("activated_at", { ascending: false }), sb.from("profiles").select("id,email"),
    sb.from("admin_users").select("role").eq("user_id", user!.id).maybeSingle()]);
  const email = new Map(users?.map((u) => [u.id, u.email]));
  return (
    <div><h1 className="mb-4 text-3xl font-semibold tracking-tight">Premium access</h1><Flash ok={searchParams.ok} error={searchParams.error} />
      {!prem?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No premium users yet.</p> : (
        <ul className="divide-y divide-line rounded-ui border border-line">{prem.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div><p>{email.get(r.user_id)}</p><p className="text-xs text-muted">Activated {fmtDateTime(r.activated_at)}{r.revoked_at ? " · revoked" : ""}</p></div>
            {me?.role === "owner" && <form action={setPremiumRevoked.bind(null, r.user_id, !r.revoked_at, "/admin/premium")}><button className="h-9 rounded-ui border border-line px-3 text-sm">{r.revoked_at ? "Restore" : "Revoke"}</button></form>}
          </li>))}</ul>)}
    </div>
  );
}
