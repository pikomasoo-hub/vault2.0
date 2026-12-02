import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const next = req.nextUrl.searchParams.get("next") ?? "/dashboard";
  const dest = /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "/dashboard";
  if (code) { const { error } = await supabaseServer().auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(dest, req.url)); }
  return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("That link is invalid or expired."), req.url));
}
