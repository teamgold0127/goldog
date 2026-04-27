import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { env } from "@/lib/env";
import { getClientIp as edgeSafeGetClientIp } from "@/lib/ip";

/* ---------- auth guard ---------- */

export async function requireAuth(): Promise<
  | { ok: true; userId: string; githubLogin?: string }
  | { ok: false; response: NextResponse }
> {
  const session = await auth();
  const user = session?.user as { id?: string; githubLogin?: string } | undefined;
  if (!session || !user?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { ok: true, userId: user.id, githubLogin: user.githubLogin };
}

/* ---------- safe error response ---------- */

export function safeError(err: unknown, status = 500, fallback = "Internal error") {
  // in production, never expose internal messages — prevents leaking tokens/API bodies/stack traces.
  // branch on env().NODE_ENV to use the Zod-validated value (direct process.env access is prohibited).
  const detail = err instanceof Error ? err.message : String(err);
  let prod = false;
  try {
    prod = env().NODE_ENV === "production";
  } catch {
    prod = process.env.NODE_ENV === "production";
  }
  if (prod) {
    console.error("[safeError]", detail);
    return NextResponse.json({ error: fallback }, { status });
  }
  return NextResponse.json({ error: fallback, detail }, { status });
}

/* ---------- timing-safe comparison ---------- */

export function timingSafeEqualString(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // to prevent length disclosure, perform a same-length comparison then return false
    crypto.timingSafeEqual(ab, ab);
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

/**
 * HMAC-SHA256 signature verification (timing-safe).
 * - When secret is not provided, always performs a dummy compare then returns false → prevents timing leak from call branching.
 * - prefix (e.g. "sha256=") should be included in the expected value by the caller.
 */
export function verifyHmacSha256Hex(
  payload: string,
  providedHex: string | null | undefined,
  secret: string | null | undefined,
  prefix = ""
): boolean {
  // even when secret is empty, run the same-cost dummy operation.
  const key = secret && secret.length > 0 ? secret : "0".repeat(32);
  const expected =
    prefix +
    crypto.createHmac("sha256", key).update(payload).digest("hex");
  const provided = providedHex ?? "";
  const ok = timingSafeEqualString(expected, provided);
  return !!secret && ok;
}

/* ---------- client IP (re-exported from lib/ip.ts — middleware/edge compatible) ---------- */

export const getClientIp = edgeSafeGetClientIp;

/* ---------- Origin/Referer validation (CSRF defense-in-depth) ----------
 * The single source of truth lives in lib/origin.ts so it can be reused
 * from both edge middleware (no DB imports allowed) and node routes.
 */
export { isOriginAllowed as verifyOrigin } from "./origin";

/* ---------- Rate Limit (Edge-compatible in-memory sliding window) ---------- */

type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

function gc() {
  if (buckets.size < MAX_BUCKETS) return;
  const now = Date.now();
  for (const [k, v] of buckets) {
    if (v.reset < now) buckets.delete(k);
    if (buckets.size < MAX_BUCKETS / 2) break;
  }
}

export type RateLimitOptions = {
  /** default windowMs */
  windowMs: number;
  /** maximum allowed requests within the window */
  max: number;
  /** key prefix (route identifier) */
  scope: string;
};

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  reset: number;
};

export function rateLimit(
  identifier: string,
  opts: RateLimitOptions
): RateLimitResult {
  const key = `${opts.scope}:${identifier}`;
  const now = Date.now();
  const cur = buckets.get(key);

  if (!cur || cur.reset < now) {
    buckets.set(key, { count: 1, reset: now + opts.windowMs });
    gc();
    return { ok: true, remaining: opts.max - 1, reset: now + opts.windowMs };
  }
  cur.count += 1;
  const remaining = Math.max(0, opts.max - cur.count);
  return { ok: cur.count <= opts.max, remaining, reset: cur.reset };
}

export function rateLimitResponse(r: RateLimitResult, opts: RateLimitOptions): NextResponse {
  const headers = rateLimitHeaders(r, opts);
  headers.set("Retry-After", String(Math.ceil((r.reset - Date.now()) / 1000)));
  return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers }
  );
}

export function rateLimitHeaders(r: RateLimitResult, opts: RateLimitOptions): Headers {
  const h = new Headers();
  h.set("X-RateLimit-Limit", String(opts.max));
  h.set("X-RateLimit-Remaining", String(r.remaining));
  h.set("X-RateLimit-Reset", String(Math.ceil(r.reset / 1000)));
  return h;
}

/* ---------- input format validation ---------- */

const CUID_RE = /^[a-z0-9]{20,40}$/i;
const RENDER_ID_RE = /^[a-z0-9-]{8,64}$/i;

export function isValidId(id: string | undefined | null): id is string {
  return !!id && CUID_RE.test(id);
}

export function isValidRenderId(id: string | undefined | null): id is string {
  return !!id && RENDER_ID_RE.test(id);
}

/* ---------- body size limit ---------- */

export async function readLimitedText(
  req: NextRequest | Request,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; response: NextResponse }> {
  const ct = req.headers.get("content-length");
  if (ct && Number(ct) > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Payload too large" }, { status: 413 }),
    };
  }
  const text = await req.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Payload too large" }, { status: 413 }),
    };
  }
  return { ok: true, text };
}

export async function readLimitedJson<T = unknown>(
  req: NextRequest | Request,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const r = await readLimitedText(req, maxBytes);
  if (!r.ok) return r;
  try {
    return { ok: true, data: JSON.parse(r.text) as T };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON" }, { status: 400 }),
    };
  }
}
