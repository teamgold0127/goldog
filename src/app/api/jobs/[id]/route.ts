import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isValidId, rateLimit, rateLimitResponse, requireAuth, safeError } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "job-read", max: 600, windowMs: 60_000 };

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  try {
    const job = await prisma.job.findUnique({
      where: { id },
      // payload contains only user-supplied input, but minimize the risk of token leakage in job result/error fields
      select: {
        id: true,
        queue: true,
        status: true,
        progress: true,
        step: true,
        projectId: true,
        result: true,
        error: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
    return NextResponse.json({ job });
  } catch (err) {
    return safeError(err);
  }
}
