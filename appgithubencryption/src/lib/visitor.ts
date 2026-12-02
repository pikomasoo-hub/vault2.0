import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

const secret = () => {
  const s = process.env.VISITOR_COOKIE_SECRET;
  if (!s || s.length < 32) throw new Error("VISITOR_COOKIE_SECRET must be set (32+ chars)");
  return s;
};
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export const VISITOR_COOKIE = "yv_vid";

/** Returns the visitor id from a valid signed cookie, or a new id (caller must set the cookie). */
export function readVisitor(req: NextRequest): { id: string; fresh: boolean; cookieValue: string } {
  const raw = req.cookies.get(VISITOR_COOKIE)?.value;
  if (raw) {
    const [id, sig] = raw.split(".");
    if (id && sig && /^[A-Za-z0-9_-]{22,43}$/.test(id)) {
      const a = Buffer.from(sig), b = Buffer.from(sign(id));
      if (a.length === b.length && timingSafeEqual(a, b)) return { id, fresh: false, cookieValue: raw };
    }
  }
  const id = randomBytes(24).toString("base64url");
  return { id, fresh: true, cookieValue: `${id}.${sign(id)}` };
}

export function ipHash(req: NextRequest): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  return createHmac("sha256", secret()).update("ip:" + ip).digest("hex").slice(0, 40);
}

export const serverSecret = secret;

// Best-effort per-instance rate limiter (the database also enforces hard daily caps).
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max = 20, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > max;
}
