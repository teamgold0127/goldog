import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueueSyncProject } from "@/lib/queue";
import {
  getClientIp,
  isValidRenderId,
  rateLimit,
  rateLimitResponse,
  readLimitedText,
  timingSafeEqualString,
} from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 256 * 1024; // 256KB
const RL = { scope: "wh-render", max: 60, windowMs: 60_000 };

function verifySignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;

  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [key, ...rest] = part.split("=");
      return [key.trim(), rest.join("=").trim()];
    })
  );

  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;

  const maxAgeMs = 5 * 60 * 1000;
  const ts = Number(timestamp) * 1000;
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > maxAgeMs) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return timingSafeEqualString(expected, signature);
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(`ip:${getClientIp(req)}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  // in production the secret is enforced by env.ts. If missing, always return 401 (even in development)
  const secret = env().RENDER_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 401 });
  }

  const r = await readLimitedText(req, MAX_BODY);
  if (!r.ok) return r.response;
  const payload = r.text;

  const header = req.headers.get("render-webhook-signature");
  if (!verifySignature(payload, header, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { type?: string; data?: { serviceId?: string } };
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const serviceId = event.data?.serviceId;
  if (!serviceId || !isValidRenderId(serviceId)) {
    return NextResponse.json({ ok: true, skipped: "no serviceId" });
  }

  const project = await prisma.project.findUnique({
    where: { renderServiceId: serviceId },
  });
  if (!project) return NextResponse.json({ ok: true, skipped: "unknown service" });

  await enqueueSyncProject(project.id, "render-webhook");

  return NextResponse.json({ ok: true });
}
