import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import * as render from "@/lib/render";
import { syncProject } from "@/lib/sync";
import {
  isValidId,
  rateLimit,
  rateLimitResponse,
  readLimitedJson,
  requireAuth,
  safeError,
} from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "redeploy", max: 20, windowMs: 60_000 };
const Body = z.object({ clearCache: z.boolean().optional() }).strict();

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  let clearCache = false;
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const r = await readLimitedJson(req, 1024);
    if (!r.ok) return r.response;
    const parsed = Body.safeParse(r.data);
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    clearCache = parsed.data.clearCache === true;
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !project.renderServiceId) {
    return NextResponse.json({ error: "Project or service not found" }, { status: 404 });
  }

  try {
    const deploy = await render.triggerDeploy(project.renderServiceId, clearCache);
    await syncProject(id);
    return NextResponse.json({ deploy });
  } catch (err) {
    return safeError(err);
  }
}
