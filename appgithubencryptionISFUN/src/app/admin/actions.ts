"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS, PUBLIC_KEYS, CONTENT_SLUGS } from "@/lib/settings-schema";
import { themeSchema } from "@/lib/theme";

const go = (path: string, key: "ok" | "error", msg: string): never => redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
const audit = (action: string, entity: string, id: string, meta: object = {}) => supabaseServer().rpc("log_audit", { p_action: action, p_entity: entity, p_entity_id: id, p_meta: meta });

export async function saveSection(key: string, fd: FormData) {
  const { user } = await requireAdmin(["owner", "admin"]);
  const sec = SECTIONS[key]; const path = `/admin/settings/${key}`;
  if (!sec) return go("/admin", "error", "Unknown section");
  const raw: Record<string, unknown> = {};
  for (const f of sec.fields) {
    const v = fd.get(f.name);
    if (f.type === "bool") raw[f.name] = v === "on";
    else if (f.type === "number") raw[f.name] = Number(v);
    else if (f.type === "lines") raw[f.name] = String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    else if (f.type === "links") raw[f.name] = String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean).map((l) => { const [label, href] = l.split("|").map((x) => x.trim()); return { label, href: href ?? "" }; });
    else if (f.type === "image") raw[f.name] = String(v ?? "") || null;
    else raw[f.name] = String(v ?? "");
  }
  const parsed = sec.schema.safeParse(raw);
  if (!parsed.success) return go(path, "error", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const sb = supabaseServer();
  const { data: existing } = await sb.from("site_settings").select("value").eq("key", key).maybeSingle();
  const value = { ...(existing?.value ?? {}), ...(parsed.data as object) };
  if (key === "storage" && value.max_retention_days < value.default_retention_days) return go(path, "error", "Maximum retention must be at least the default.");
  const { error } = await sb.from("site_settings").upsert({ key, value, is_public: PUBLIC_KEYS.has(key), updated_by: user.id });
  if (error) return go(path, "error", "Could not save: " + error.message);
  await audit("settings.update", "site_settings", key);
  revalidateTag("site");
  revalidatePath("/", "layout");
  go(path, "ok", "Saved. The public site is updated.");
}

export async function saveContent(slug: string, fd: FormData) {
  const { user } = await requireAdmin(["owner", "admin"]);
  const path = `/admin/content/${slug}`;
  if (!CONTENT_SLUGS.some((c) => c.slug === slug) && !/^doc-[a-z0-9-]{2,40}$/.test(slug)) return go("/admin", "error", "Unknown page");
  const title = z.string().trim().min(1).max(120).safeParse(fd.get("title"));
  let body = String(fd.get("body") ?? "");
  if (!title.success) return go(path, "error", "Title is required.");
  if (body.length > 60_000) return go(path, "error", "Content is too long.");
  if (slug === "faq") {
    try { const j = JSON.parse(body); const ok = z.array(z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(2000) })).max(50).parse(j); body = JSON.stringify(ok); }
    catch { return go(path, "error", "Invalid FAQ data."); }
  }
  const { error } = await supabaseServer().from("site_content").upsert({ slug, title: title.data, body_md: body, published: true, updated_by: user.id });
  if (error) return go(path, "error", "Could not save: " + error.message);
  await audit("content.update", "site_content", slug);
  revalidateTag("site");
  revalidatePath("/", "layout");
  go(path, "ok", "Saved.");
}

const DEFAULT_THEME = { radius: 14, font: "inter", light: { bg: "#fafaf9", surface: "#ffffff", text: "#1c1917", muted: "#78716c", border: "#e7e5e4", primary: "#1c1917", accent: "#0d9488" }, dark: { bg: "#0c0a09", surface: "#171412", text: "#fafaf9", muted: "#a8a29e", border: "#292524", primary: "#fafaf9", accent: "#2dd4bf" } };

export async function themeAction(intent: "draft" | "publish" | "reset", configJson: string) {
  const { user } = await requireAdmin(["owner", "admin"]);
  const sb = supabaseServer();
  let config: unknown = DEFAULT_THEME;
  if (intent !== "reset") { const p = themeSchema.safeParse(JSON.parse(configJson)); if (!p.success) return { ok: false, message: "Invalid theme: " + p.error.issues[0].message }; config = p.data; }
  const rows = intent === "draft" ? ["draft"] : ["draft", "published"];
  for (const mode of rows) { const { error } = await sb.from("theme_settings").upsert({ mode, config, updated_by: user.id }); if (error) return { ok: false, message: error.message }; }
  await audit("theme." + intent, "theme_settings", intent);
  revalidateTag("site");
  revalidatePath("/", "layout");
  return { ok: true, message: intent === "draft" ? "Draft saved." : intent === "publish" ? "Published to the live site." : "Reset to defaults." };
}

export async function approvePayment(id: string, fd: FormData) {
  await requireAdmin(["owner", "admin"]);
  const { error } = await supabaseServer().rpc("approve_payment", { p_payment_id: id, p_note: String(fd.get("note") ?? "") || null });
  if (error) return go("/admin/payments", "error", error.message);
  revalidatePath("/admin/payments"); go("/admin/payments", "ok", "Payment approved. Lifetime premium is now active for that user.");
}
export async function rejectPayment(id: string, fd: FormData) {
  await requireAdmin(["owner", "admin"]);
  const { error } = await supabaseServer().rpc("reject_payment", { p_payment_id: id, p_reason: String(fd.get("reason") ?? ""), p_note: String(fd.get("note") ?? "") || null });
  if (error) return go("/admin/payments", "error", error.message);
  revalidatePath("/admin/payments"); go("/admin/payments", "ok", "Payment rejected.");
}
export async function addPaymentNote(id: string, fd: FormData) {
  await requireAdmin(["owner", "admin"]);
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000);
  if (!note) return go("/admin/payments", "error", "Write a note first.");
  const { error } = await supabaseServer().rpc("add_payment_note", { p_payment: id, p_note: note });
  if (error) return go("/admin/payments", "error", error.message);
  revalidatePath("/admin/payments"); go("/admin/payments", "ok", "Note saved.");
}
export async function setPremiumRevoked(userId: string, revoked: boolean, back: string) {
  await requireAdmin(["owner"]);
  const { error } = await supabaseServer().rpc("set_premium_revoked", { p_user: userId, p_revoked: revoked });
  if (error) return go(back, "error", error.message);
  revalidatePath(back); go(back, "ok", revoked ? "Premium revoked." : "Premium restored.");
}
export async function deleteAnyFile(id: string, path: string) {
  await requireAdmin(["owner", "admin"]);
  const sb = supabaseServer();
  await sb.storage.from("encrypted-files").remove([path]);
  const { error } = await sb.from("encrypted_files").delete().eq("id", id);
  if (error) return go("/admin/files", "error", error.message);
  await audit("file.delete", "encrypted_files", id);
  revalidatePath("/admin/files"); go("/admin/files", "ok", "File deleted.");
}
export async function addAdmin(fd: FormData) {
  await requireAdmin(["owner"]);
  const { error } = await supabaseServer().rpc("add_admin", { p_email: String(fd.get("email") ?? ""), p_role: String(fd.get("role") ?? "support") });
  if (error) return go("/admin/account", "error", error.message);
  go("/admin/account", "ok", "Admin access granted.");
}
export async function removeAdmin(userId: string) {
  await requireAdmin(["owner"]);
  const { error } = await supabaseServer().rpc("remove_admin", { p_user: userId });
  if (error) return go("/admin/account", "error", error.message);
  go("/admin/account", "ok", "Admin access removed.");
}
export async function changeOwnPassword(fd: FormData) {
  const { user } = await requireAdmin();
  const p = z.string().min(10).max(128).safeParse(fd.get("password"));
  if (!p.success || fd.get("password") !== fd.get("confirm")) return go("/admin/account", "error", "Passwords must match and be at least 10 characters.");
  const sb = supabaseServer();
  const { error } = await sb.auth.updateUser({ password: p.data });
  if (error) return go("/admin/account", "error", "Could not change password.");
  await sb.from("notifications").insert({ user_id: user.id, type: "security", title: "Password changed", body: "Your admin password was updated." });
  go("/admin/account", "ok", "Password updated.");
}

export async function createDoc(fd: FormData) {
  const { user } = await requireAdmin(["owner", "admin"]);
  const title = z.string().trim().min(2).max(120).safeParse(fd.get("title"));
  if (!title.success) return go("/admin/legal", "error", "Give the document a title (2+ characters).");
  const base = title.data.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36) || "document";
  const slug = `doc-${base}`;
  const sb = supabaseServer();
  const { data: exists } = await sb.from("site_content").select("slug").eq("slug", slug).maybeSingle();
  if (exists) return go("/admin/legal", "error", "A document with that name already exists.");
  const { error } = await sb.from("site_content").insert({ slug, title: title.data, body_md: "Write your document here.", published: true, updated_by: user.id });
  if (error) return go("/admin/legal", "error", "Could not create: " + error.message);
  await audit("content.create", "site_content", slug);
  revalidateTag("site"); revalidatePath("/", "layout");
  redirect(`/admin/content/${slug}?ok=${encodeURIComponent("Document created. Write it below and save.")}`);
}

export async function deleteDoc(slug: string) {
  await requireAdmin(["owner", "admin"]);
  if (!/^doc-[a-z0-9-]{2,40}$/.test(slug)) return go("/admin/legal", "error", "Only custom documents can be deleted.");
  const { error } = await supabaseServer().from("site_content").delete().eq("slug", slug);
  if (error) return go("/admin/legal", "error", error.message);
  await audit("content.delete", "site_content", slug);
  revalidateTag("site"); revalidatePath("/", "layout");
  go("/admin/legal", "ok", "Document deleted.");
}
