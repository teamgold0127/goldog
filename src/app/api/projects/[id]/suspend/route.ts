import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import * as render from "@/lib/render";
import { syncProject } from "@/lib/sync";
import { isValidId, rateLimit, rateLimitResponse, requireAuth, safeError } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "suspend", max: 10, windowMs: 60_000 };

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !project.renderServiceId) {
    return NextResponse.json({ error: "Project or service not found" }, { status: 404 });
  }

  try {
    await render.suspendService(project.renderServiceId);
    // Render's suspend is async — give it a moment so syncProject sees the new state.
    await new Promise((r) => setTimeout(r, 1500));
    const updated = await syncProject(id);
    return NextResponse.json({ project: updated });
  } catch (err) {
    return safeError(err);
  }
}
