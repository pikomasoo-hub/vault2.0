import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { Flash } from "@/components/Flash";
import { updateProfile, changePassword } from "../actions";
export const metadata: Metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: profile } = await sb.from("profiles").select("display_name,username,email,created_at").eq("id", user!.id).maybeSingle();
  return (
    <div className="max-w-xl space-y-10">
      <div><h1 className="mb-4 text-3xl font-semibold tracking-tight">Profile & security</h1><Flash ok={searchParams.ok} error={searchParams.error} /></div>
      <form action={updateProfile} className="card space-y-4 p-5">
        <h2 className="font-medium">Profile</h2>
        <div><label htmlFor="display_name" className="label">Display name</label><input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ""} maxLength={80} className="input" /></div>
        <div><label htmlFor="username" className="label">Username</label><input id="username" name="username" defaultValue={profile?.username ?? ""} pattern="[a-zA-Z0-9_]{3,24}" title="3 to 24 letters, numbers or underscore" className="input" /><p className="mt-1 text-xs text-muted">Shown on your dashboard. 3 to 24 letters, numbers or underscore.</p></div>
        <div><span className="label">Email</span><p className="text-sm text-muted">{profile?.email ?? user!.email}</p></div>
        <button className="btn-primary">Save profile</button>
      </form>
      <form action={changePassword} className="card space-y-4 p-5">
        <h2 className="font-medium">Change password</h2>
        <div><label htmlFor="password" className="label">New password</label><input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" /></div>
        <div><label htmlFor="confirm" className="label">Confirm new password</label><input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input" /></div>
        <button className="btn-primary">Update password</button>
      </form>
    </div>
  );
}
