import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import * as render from "@/lib/render";
import { syncProject } from "@/lib/sync";
import {
  isValidId,
  isValidRenderId,
  rateLimit,
  rateLimitResponse,
  requireAuth,
  safeError,
} from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "promote", max: 10, windowMs: 60_000 };

export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string; deployId: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id, deployId } = await ctx.params;
  if (!isValidId(id) || !isValidRenderId(deployId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !project.renderServiceId) {
    return NextResponse.json({ error: "Project or service not found" }, { status: 404 });
  }

  // prevent cross-project rollback using a deployId belonging to a different project
  const deploy = await prisma.deployment.findUnique({
    where: { renderDeployId: deployId },
  });
  if (!deploy || deploy.projectId !== project.id) {
    return NextResponse.json({ error: "Deploy not found for project" }, { status: 404 });
  }

  try {
    const result = await render.rollbackDeploy(project.renderServiceId, deployId);
    await syncProject(id);
    return NextResponse.json({ deploy: result });
  } catch (err) {
    return safeError(err);
  }
}
