import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { readVisitor, ipHash, serverSecret, rateLimited, VISITOR_COOKIE } from "@/lib/visitor";

export const dynamic = "force-dynamic";

async function handle(req: NextRequest, consume: boolean) {
  const action = req.nextUrl.searchParams.get("action") === "decrypt" ? "decrypt" : "encrypt";
  const ip = ipHash(req);
  if (rateLimited(ip + (consume ? ":c" : ":g") + action, consume ? 10 : 60)) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }
  const sb = supabaseServer();
  const [{ data: { user } }, settings] = await Promise.all([sb.auth.getUser(), getSettings()]);
  const limits = settings.limits;
  const MB = 1024 * 1024;

  let premium = false;
  if (user) {
    const { data } = await sb.from("premium_access").select("id").eq("user_id", user.id).is("revoked_at", null).maybeSingle();
    premium = !!data;
  }
  const base = { encryption: settings.encryption, signedIn: !!user, premium, maxBytes: (premium ? limits.premium_max_mb : limits.free_max_mb) * MB };
  if (premium || (action === "decrypt" && limits.limit_decrypt === false)) return NextResponse.json({ ...base, allowed: true, unlimited: true });

  const v = readVisitor(req);
  const { data, error } = await sb.rpc("free_usage", {
    p_secret: serverSecret(), p_visitor: action === "decrypt" ? v.id + "-d" : v.id, p_ip: action === "decrypt" ? ip + ":d" : ip, p_max: limits.free_per_day,
    p_tz: limits.reset_timezone, p_consume: consume,
  });
  if (error || !data) return NextResponse.json({ error: "Usage check failed. Please try again." }, { status: 500 });
  const res = NextResponse.json({
    ...base, allowed: consume ? data.consumed : data.allowed, used: data.used, limit: data.limit,
    remaining: Math.max(0, data.limit - data.used), resetIn: data.reset_in,
  });
  if (v.fresh) res.cookies.set(VISITOR_COOKIE, v.cookieValue, {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export const GET = (req: NextRequest) => handle(req, false);
export const POST = (req: NextRequest) => handle(req, true);
