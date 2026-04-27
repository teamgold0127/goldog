import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { syncAllProjects } from "@/lib/sync";
import { rateLimit, rateLimitResponse, safeError, timingSafeEqualString, getClientIp } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "cron-sync", max: 10, windowMs: 60_000 };

function authorize(req: NextRequest) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  if (!token) return false;
  return timingSafeEqualString(token, env().INTERNAL_CRON_TOKEN);
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(`ip:${getClientIp(req)}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const summary = await syncAllProjects();
    return NextResponse.json({ success: true, ...summary });
  } catch (err) {
    return safeError(err);
  }
}

// GET intentionally not supported: cron triggers always use POST + Bearer.
// Blocking GET with side effects reduces the attack surface against CSRF.
