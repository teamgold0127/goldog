import type { NextRequest } from "next/server";
import { env } from "./env";

const isProd = process.env.NODE_ENV === "production";

/**
 * Edge-safe client IP extraction. Separated from lib/security.ts (which depends on auth modules)
 * so it can be used in middleware/edge runtime. The TRUSTED_PROXY gate limits which headers are
 * trusted — prevents rate-limit bypass via header spoofing on direct (loopback) access.
 */
export function getClientIp(req: NextRequest | Request): string {
  const h = req.headers;
  const trust = (() => {
    try {
      return env().TRUSTED_PROXY;
    } catch {
      return isProd ? "cf" : "none";
    }
  })();

  if (trust === "cf") {
    const cf = h.get("cf-connecting-ip");
    return cf ? cf.trim() : "unknown";
  }
  if (trust === "xff") {
    const xff = h.get("x-forwarded-for");
    if (xff) return xff.split(",")[0].trim();
    const xri = h.get("x-real-ip");
    if (xri) return xri.trim();
  }
  return "unknown";
}
