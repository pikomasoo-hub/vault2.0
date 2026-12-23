"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

const back = (path: string, key: "ok" | "error", msg: string): never => redirect(`${path}?${key}=${encodeURIComponent(msg)}`);

export async function markAllRead() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/dashboard", "layout");
}

export async function markRead(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!id) return;
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/dashboard", "layout");
}

export async function updateProfile(fd: FormData) {
  const user = await requireUser();
  const display_name = z.string().trim().max(80).safeParse(fd.get("display_name"));
  const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, "Username: 3–24 letters, numbers or underscore.").or(z.literal("")).safeParse(fd.get("username"));
  if (!display_name.success) back("/dashboard/profile", "error", "Display name is too long.");
  if (!username.success) back("/dashboard/profile", "error", username.error.issues[0].message);
  const sb = supabaseServer();
  const { error } = await sb.from("profiles").update({ display_name: display_name.data! || null, username: username.data! || null }).eq("id", user.id);
  if (error) back("/dashboard/profile", "error", /duplicate|unique/i.test(error.message) ? "That username is already taken." : "Could not save your profile.");
  revalidatePath("/dashboard", "layout");
  back("/dashboard/profile", "ok", "Profile updated.");
}

export async function changePassword(fd: FormData) {
  const p = z.string().min(10, "Use at least 10 characters.").max(128).safeParse(fd.get("password"));
  if (!p.success) back("/dashboard/profile", "error", p.error.issues[0].message);
  if (fd.get("password") !== fd.get("confirm")) back("/dashboard/profile", "error", "Passwords don't match.");
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) back("/login", "error", "Sign in again.");
  const { error } = await sb.auth.updateUser({ password: p.data! });
  if (error) back("/dashboard/profile", "error", "Could not update the password.");
  await sb.from("notifications").insert({ user_id: user!.id, type: "security", title: "Password changed", body: "Your password was updated from your profile page." });
  back("/dashboard/profile", "ok", "Password updated.");
}

export async function createTicket(fd: FormData) {
  await requireUser();
  const subject = String(fd.get("subject") ?? "").trim();
  const category = String(fd.get("category") ?? "general");
  const body = String(fd.get("body") ?? "").trim();
  const { data, error } = await supabaseServer().rpc("create_ticket", { p_subject: subject, p_category: category, p_body: body });
  if (error || !data) back("/dashboard/support", "error", /subject|message|category|open tickets/i.test(error?.message ?? "") ? error!.message : "Could not open the ticket. Try again.");
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/support/${data}`);
}

export async function replyTicket(fd: FormData) {
  await requireUser();
  const id = String(fd.get("id") ?? "");
  const body = String(fd.get("body") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) back("/dashboard/support", "error", "Invalid ticket.");
  if (!body) back(`/dashboard/support/${id}`, "error", "Write a message first.");
  const { error } = await supabaseServer().rpc("add_ticket_message", { p_ticket: id, p_body: body });
  if (error) back(`/dashboard/support/${id}`, "error", /closed/i.test(error.message) ? "This ticket is closed." : "Could not send the message.");
  revalidatePath(`/dashboard/support/${id}`);
  revalidatePath("/dashboard/support");
  back(`/dashboard/support/${id}`, "ok", "Message sent.");
}
