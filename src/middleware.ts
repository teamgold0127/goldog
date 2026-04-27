import { NextResponse, type NextRequest } from "next/server";
// edge-safe — import directly from lib/ip.ts + lib/origin.ts, which do not pull in auth/db modules.
// Single source of truth for CSRF/IP validation is shared with lib/security (prevents duplicate logic regression).
import { getClientIp } from "@/lib/ip";
import { isOriginAllowed } from "@/lib/origin";

const PUBLIC_API_PREFIXES = [
  "/api/auth",
  "/api/webhooks",
  "/api/cron",
  "/api/health",
];

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function sessionCookieName() {
  return process.env.NODE_ENV === "production"
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";
}

/* ---- in-memory rate limit (Edge-compatible) — supplements Cloudflare WAF/Rate Rules ---- */
type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();

function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || cur.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) {
      // lightweight GC: evict expired entries first
      for (const [k, v] of buckets) {
        if (v.reset < now) buckets.delete(k);
        if (buckets.size < 2500) break;
      }
    }
    return { ok: true, retryAfter: 0 };
  }
  cur.count += 1;
  if (cur.count > max) {
    return { ok: false, retryAfter: Math.ceil((cur.reset - now) / 1000) };
  }
  return { ok: true, retryAfter: 0 };
}

// IP resolution is consolidated into lib/security.getClientIp — TRUSTED_PROXY gate (cf/xff/none) applied consistently.
// No separate helper: prevents dual source-of-truth regression.

// CSRF Origin/Referer validation is consolidated into lib/origin.isOriginAllowed.
// Middleware and routes share the same logic — eliminates the risk of host header reflection bypass.

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const ip = getClientIp(req);

  // 1) global IP rate limit (first line of defense)
  const ipLimit = rateLimit(`ip:${ip}`, 300, 60_000);
  if (!ipLimit.ok) {
    return new NextResponse(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(ipLimit.retryAfter),
      },
    });
  }

  // 2) login / auth callbacks / public paths — pass through
  if (pathname === "/login") return NextResponse.next();
  const isPublicApi = PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p));

  // 3) Origin/Referer validation on state-mutating APIs (CSRF defense-in-depth)
  //    webhooks arrive from external sources → replaced by HMAC validation. /api/auth uses NextAuth's own CSRF.
  if (
    pathname.startsWith("/api") &&
    !SAFE_METHODS.has(req.method) &&
    !pathname.startsWith("/api/webhooks") &&
    !pathname.startsWith("/api/auth") &&
    !pathname.startsWith("/api/cron")
  ) {
    if (!isOriginAllowed(req)) {
      return NextResponse.json({ error: "Bad origin" }, { status: 403 });
    }
  }

  if (isPublicApi) return NextResponse.next();

  // 4) AUTH_SECRET not set means bootstrap phase — delegate to each route's own guard
  if (!process.env.AUTH_SECRET) return NextResponse.next();

  // 5) check session cookie presence (precise validation is done in each route's requireAuth)
  const token = req.cookies.get(sessionCookieName())?.value;
  if (token) return NextResponse.next();

  if (pathname.startsWith("/api")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL("/login", req.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
