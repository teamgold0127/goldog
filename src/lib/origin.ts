import type { NextRequest } from "next/server";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const isProd = process.env.NODE_ENV === "production";

function safeOrigin(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function configuredOrigins(): string[] {
  const list = new Set<string>();
  // direct process.env access — works as-is in middleware/edge runtime.
  // (lib/env.ts is only used when server-only zod validation is needed)
  if (process.env.NEXT_PUBLIC_APP_URL) {
    const o = safeOrigin(process.env.NEXT_PUBLIC_APP_URL);
    if (o) list.add(o);
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const o of process.env.ALLOWED_ORIGINS.split(",")) {
      const t = o.trim();
      if (t) list.add(t);
    }
  }
  return [...list];
}

/**
 * Edge-safe Origin/Referer validation. In production, host reflection is blocked and
 * only the fixed values of NEXT_PUBLIC_APP_URL + ALLOWED_ORIGINS are compared — prevents bypass via forged host header.
 * In dev, the host header is also accepted to preserve local development convenience.
 */
export function isOriginAllowed(req: NextRequest | Request): boolean {
  const method = req.method.toUpperCase();
  if (SAFE_METHODS.has(method)) return true;

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  const allowed = configuredOrigins();
  if (!isProd) {
    const host = req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto") ?? "https";
    if (host) allowed.push(`${proto}://${host}`);
  }

  const candidate = origin ?? (referer ? safeOrigin(referer) : null);
  if (!candidate) return !isProd; // dev: missing header allowed / prod: reject
  return allowed.includes(candidate);
}
