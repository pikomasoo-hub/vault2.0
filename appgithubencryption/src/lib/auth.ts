import "server-only";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export async function requireUser() {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) redirect("/login");
  return user;
}

/** Server-side admin gate. Call at the top of every admin page and server action. */
export async function requireAdmin(roles: string[] = ["owner", "admin", "support"]) {
  const user = await requireUser();
  const { data } = await supabaseServer().from("admin_users").select("role").eq("user_id", user.id).maybeSingle();
  if (!data || !roles.includes(data.role)) redirect("/");
  return { user, role: data.role as string };
}
