import { NextRequest, NextResponse } from "next/server";
import { syncProject } from "@/lib/sync";
import { isValidId, rateLimit, rateLimitResponse, requireAuth, safeError } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "sync", max: 30, windowMs: 60_000 };

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) return rateLimitResponse(limit, RL);

  try {
    const project = await syncProject(id);
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return NextResponse.json({ project });
  } catch (err) {
    return safeError(err);
  }
}
