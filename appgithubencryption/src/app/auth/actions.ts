"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { rateLimited } from "@/lib/visitor";

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10, "Use at least 10 characters.").max(128);
const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?!\/)[\w\-/?=&.]*$/.test(n) ? n : "/dashboard");
const ip = () => headers().get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const back = (path: string, msg: string): never => redirect(`${path}?error=${encodeURIComponent(msg)}`);

export async function signIn(fd: FormData) {
  const next = safeNext(fd.get("next"));
  if (rateLimited("login:" + ip(), 8, 60_000)) back("/login", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email"));
  if (!e.success) back("/login", "Enter a valid email.");
  const { error } = await supabaseServer().auth.signInWithPassword({ email: e.data!, password: String(fd.get("password") ?? "") });
  if (error) back("/login", /confirm/i.test(error.message) ? "Please confirm your email first. Check your inbox for the confirmation link." : "Incorrect email or password.");
  redirect(next);
}

export async function signUp(fd: FormData) {
  if (rateLimited("signup:" + ip(), 5, 60_000)) back("/register", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email")), p = password.safeParse(fd.get("password"));
  if (!e.success) back("/register", "Enter a valid email.");
  if (!p.success) back("/register", p.error!.issues[0].message);
  if (fd.get("password") !== fd.get("confirm")) back("/register", "Passwords don't match.");
  const { data, error } = await supabaseServer().auth.signUp({
    email: e.data!, password: p.data!,
    // yv_app tells the database this is a Vault signup: it must confirm email before signing in.
    options: { data: { yv_app: "vault" }, emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard` },
  });
  if (error) back("/register", /registered|exists/i.test(error.message) ? "That email already has an account." : "Could not create the account. Try again.");
  if (data.session) redirect("/dashboard");
  redirect("/login?notice=" + encodeURIComponent("Account created. We sent a confirmation link to your email. Open it, then sign in."));
}

export async function resendConfirmation(fd: FormData) {
  if (rateLimited("resend:" + ip(), 3, 60_000)) back("/login", "Too many attempts. Wait a minute and try again.");
  const e = email.safeParse(fd.get("email"));
  if (!e.success) back("/login", "Enter a valid email.");
  await supabaseServer().auth.resend({ type: "signup", email: e.data!, options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard` } });
  // Same response whether or not the account exists.
  redirect("/login?notice=" + encodeURIComponent("If that account needs confirmation, a new link is on its way. Check your inbox and spam folder."));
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
