import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const next = sp.get("next") ?? "/dashboard";
  const dest = /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "/dashboard";
  const code = sp.get("code");
  const tokenHash = sp.get("token_hash");
  const type = sp.get("type") as EmailOtpType | null;

  // Email confirmation and recovery links can arrive as token_hash + type.
  if (tokenHash && type) {
    const { error } = await supabaseServer().auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(dest, req.url));
  }
  if (code) {
    const { error } = await supabaseServer().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(dest, req.url));
  }
  return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("That link is invalid or expired. Request a new one."), req.url));
}
