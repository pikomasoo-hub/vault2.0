import { supabaseServer } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/format";

export default async function AdminUsers() {
  const sb = supabaseServer();
  const [{ data: users }, { data: prem }, { data: admins }] = await Promise.all([
    sb.from("profiles").select("id,email,created_at").order("created_at", { ascending: false }).limit(200),
    sb.from("premium_access").select("user_id,revoked_at"), sb.from("admin_users").select("user_id,role")]);
  const p = new Map(prem?.map((x) => [x.user_id, x])), a = new Map(admins?.map((x) => [x.user_id, x.role]));
  return (
    <div><h1 className="mb-6 text-3xl font-semibold tracking-tight">Users</h1>
      <div className="overflow-x-auto rounded-ui border border-line"><table className="w-full text-left text-sm">
        <thead className="text-muted"><tr><th className="p-3">Email</th><th className="p-3">Joined</th><th className="p-3">Plan</th><th className="p-3">Role</th></tr></thead>
        <tbody>{users?.map((u) => <tr key={u.id} className="border-t border-line"><td className="p-3">{u.email}</td><td className="p-3">{fmtDate(u.created_at)}</td>
          <td className="p-3">{p.get(u.id) ? (p.get(u.id)!.revoked_at ? "Premium (revoked)" : "Premium") : "Free"}</td><td className="p-3">{a.get(u.id) ?? "-"}</td></tr>)}</tbody></table></div></div>
  );
}
