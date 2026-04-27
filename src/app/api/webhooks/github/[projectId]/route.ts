import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { enqueueSyncProject } from "@/lib/queue";
import {
  getClientIp,
  isValidId,
  rateLimit,
  rateLimitResponse,
  readLimitedText,
  verifyHmacSha256Hex,
} from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 1 * 1024 * 1024; // 1MB — GitHub's official max is 25MB but we only accept push/pr events so limit to 1MB
const RL = { scope: "wh-github", max: 120, windowMs: 60_000 };

// in-memory delivery-id cache (replay defense). Per-instance memory, ~10-minute window.
const seenDeliveries = new Map<string, number>();
const DELIVERY_TTL = 10 * 60 * 1000;
function dedupeDelivery(id: string): boolean {
  const now = Date.now();
  if (seenDeliveries.size > 5_000) {
    for (const [k, v] of seenDeliveries) {
      if (v + DELIVERY_TTL < now) seenDeliveries.delete(k);
      if (seenDeliveries.size < 2_500) break;
    }
  }
  if (seenDeliveries.has(id)) return false;
  seenDeliveries.set(id, now);
  return true;
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ projectId: string }> }
) {
  const limit = rateLimit(`ip:${getClientIp(req)}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  const { projectId } = await ctx.params;
  // invalid IDs also return 401 — prevents projectId enumeration
  if (!isValidId(projectId)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const r = await readLimitedText(req, MAX_BODY);
  if (!r.ok) return r.response;
  const payload = r.text;
  const signature = req.headers.get("x-hub-signature-256");

  // always proceed to the signature verification step regardless of project existence (prevents information/timing disclosure)
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  const secret = project?.githubWebhookSecret ?? null;

  if (!verifyHmacSha256Hex(payload, signature, secret, "sha256=")) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  // verifyHmacSha256Hex returns false when secret is absent → reaching here means project exists and verification passed
  if (!project) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // replay defense
  const delivery = req.headers.get("x-github-delivery");
  if (delivery) {
    if (!dedupeDelivery(`${projectId}:${delivery}`)) {
      return NextResponse.json({ ok: true, skipped: "duplicate" });
    }
  }

  const event = req.headers.get("x-github-event");
  if (event === "ping") return NextResponse.json({ ok: true, pong: true });
  if (event !== "push" && event !== "pull_request") {
    return NextResponse.json({ ok: true, skipped: event });
  }

  await enqueueSyncProject(projectId, `github:${event}`);
  return NextResponse.json({ ok: true, scheduled: true });
}
