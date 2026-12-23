"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { z } from "zod";

const go = (path: string, key: "ok" | "error", msg: string): never => redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
const audit = (action: string, entity: string, id: string, meta: object = {}) => supabaseServer().rpc("log_audit", { p_action: action, p_entity: entity, p_entity_id: id, p_meta: meta });

export async function replyTicketAdmin(fd: FormData) {
  await requireAdmin(["owner", "admin", "support"]);
  const id = String(fd.get("id") ?? "");
  const body = String(fd.get("body") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) go("/admin/support", "error", "Invalid ticket.");
  if (!body) go(`/admin/support/${id}`, "error", "Write a reply first.");
  const { error } = await supabaseServer().rpc("add_ticket_message", { p_ticket: id, p_body: body });
  if (error) go(`/admin/support/${id}`, "error", /closed/i.test(error.message) ? "Ticket is closed." : "Could not send the reply.");
  revalidatePath(`/admin/support/${id}`);
  revalidatePath("/admin/support");
  go(`/admin/support/${id}`, "ok", "Reply sent.");
}

export async function setTicketStatus(fd: FormData) {
  await requireAdmin(["owner", "admin", "support"]);
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const { error } = await supabaseServer().rpc("set_ticket_status", { p_ticket: id, p_status: status });
  if (error) go(`/admin/support/${id}`, "error", error.message);
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${id}`);
  go(`/admin/support/${id}`, "ok", `Ticket marked ${status}.`);
}

const releaseSchema = z.object({
  version: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(4000),
  download_url: z.string().trim().url().refine((u) => u.startsWith("https://"), "Download URL must start with https://"),
  size_bytes: z.union([z.literal(""), z.coerce.number().int().positive().max(1_000_000_000)]).optional(),
});

export async function saveRelease(fd: FormData) {
  const { user } = await requireAdmin(["owner", "admin"]);
  const parsed = releaseSchema.safeParse({
    version: String(fd.get("version") ?? ""), notes: String(fd.get("notes") ?? ""),
    download_url: String(fd.get("download_url") ?? ""), size_bytes: String(fd.get("size_bytes") ?? ""),
  });
  if (!parsed.success) go("/admin/releases", "error", parsed.error.issues.map((i) => i.message).join("; "));
  const sb = supabaseServer();
  const { data, error } = await sb.from("app_releases").insert({
    version: parsed.data!.version, notes: parsed.data!.notes || null, download_url: parsed.data!.download_url,
    size_bytes: parsed.data!.size_bytes ? Number(parsed.data!.size_bytes) : null, published: fd.get("published") === "on",
  }).select("id").single();
  if (error || !data) go("/admin/releases", "error", "Could not save the release.");
  await audit("release.create", "app_releases", data!.id);
  revalidatePath("/download");
  go("/admin/releases", "ok", "Release saved. It is now on the download page.");
}

export async function toggleRelease(fd: FormData) {
  await requireAdmin(["owner", "admin"]);
  const id = String(fd.get("id") ?? "");
  const published = String(fd.get("published") ?? "") === "true";
  const { error } = await supabaseServer().from("app_releases").update({ published: !published }).eq("id", id);
  if (error) go("/admin/releases", "error", error.message);
  revalidatePath("/download");
  go("/admin/releases", "ok", published ? "Release hidden from the download page." : "Release published.");
}

export async function deleteRelease(fd: FormData) {
  await requireAdmin(["owner", "admin"]);
  const id = String(fd.get("id") ?? "");
  const { error } = await supabaseServer().from("app_releases").delete().eq("id", id);
  if (error) go("/admin/releases", "error", error.message);
  await audit("release.delete", "app_releases", id);
  revalidatePath("/download");
  go("/admin/releases", "ok", "Release deleted.");
}
