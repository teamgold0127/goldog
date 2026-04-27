import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { PROJECT_PUBLIC_SELECT } from "@/lib/projects";
import * as render from "@/lib/render";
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

const RL = { scope: "pr-prev", max: 20, windowMs: 60_000 };
const Schema = z.object({ enabled: z.boolean() }).strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  const body = await readLimitedJson(req, 1024);
  if (!body.ok) return body.response;
  const parsed = Schema.safeParse(body.data);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !project.renderServiceId) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    await render.setPullRequestPreviews(project.renderServiceId, parsed.data.enabled);
    const updated = await prisma.project.update({
      where: { id },
      data: { pullRequestPreviewsEnabled: parsed.data.enabled },
      select: PROJECT_PUBLIC_SELECT,
    });
    return NextResponse.json({ project: updated });
  } catch (err) {
    return safeError(err);
  }
}
