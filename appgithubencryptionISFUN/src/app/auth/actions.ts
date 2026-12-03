"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { rateLimited, serverSecret } from "@/lib/visitor";

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10, "Use at least 10 characters.").max(128);
const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?!\/)[\w\-/?=&.]*$/.test(n) ? n : "/dashboard");
const ip = () => headers().get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";
const back = (path: string, msg: string): never => redirect(`${path}?error=${encodeURIComponent(msg)}`);

export async function signIn(fd: FormData) {
  const next = safeNext(fd.get("next"));
  if (rateLimited("login:" + ip(), 8, 60_000)) back("/login", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email"));
  if (!e.success) back("/login", "Enter a valid email.");
  const { error } = await supabaseServer().auth.signInWithPassword({ email: e.data!, password: String(fd.get("password") ?? "") });
  if (error) back("/login", /confirm/i.test(error.message) ? "Please confirm your email first." : "Incorrect email or password.");
  redirect(next);
}

export async function signUp(fd: FormData) {
  if (rateLimited("signup:" + ip(), 5, 60_000)) back("/register", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email")), p = password.safeParse(fd.get("password"));
  if (!e.success) back("/register", "Enter a valid email.");
  if (!p.success) back("/register", p.error!.issues[0].message);
  if (fd.get("password") !== fd.get("confirm")) back("/register", "Passwords don't match.");
  const sb = supabaseServer();
  const { error } = await sb.rpc("register_user", { p_secret: serverSecret(), p_email: e.data!, p_password: p.data! });
  if (error) back("/register", /already/.test(error.message) ? "That email already has an account." : "Could not create the account. Try again.");
  const { error: signErr } = await sb.auth.signInWithPassword({ email: e.data!, password: p.data! });
  if (signErr) redirect("/login?notice=" + encodeURIComponent("Account created. Please sign in."));
  redirect("/dashboard");
}

export async function requestReset(fd: FormData) {
  if (rateLimited("reset:" + ip(), 4, 60_000)) back("/forgot", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email"));
  if (!e.success) back("/forgot", "Enter a valid email.");
  await supabaseServer().auth.resetPasswordForEmail(e.data!, { redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
  // Same response whether or not the account exists.
  redirect("/login?notice=" + encodeURIComponent("If that email has an account, a reset link is on its way."));
}

export async function updatePassword(fd: FormData) {
  const p = password.safeParse(fd.get("password"));
  if (!p.success) back("/reset-password", p.error!.issues[0].message);
  if (fd.get("password") !== fd.get("confirm")) back("/reset-password", "Passwords don't match.");
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) back("/login", "Your reset link expired. Request a new one.");
  const { error } = await sb.auth.updateUser({ password: p.data! });
  if (error) back("/reset-password", "Could not update the password.");
  await sb.from("notifications").insert({ user_id: user!.id, type: "security", title: "Password changed", body: "Your password was updated." });
  redirect("/dashboard?notice=" + encodeURIComponent("Password updated."));
}
