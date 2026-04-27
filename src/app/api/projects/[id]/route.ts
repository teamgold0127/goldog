import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteProject, getProject } from "@/lib/projects";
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

const RL_READ = { scope: "project-read", max: 240, windowMs: 60_000 };
const RL_DELETE = { scope: "project-delete", max: 10, windowMs: 10 * 60_000 };

const DeleteBody = z.object({ deleteService: z.boolean().optional() }).strict();

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL_READ);
  if (!limit.ok) return rateLimitResponse(limit, RL_READ);

  try {
    const project = await getProject(id);
    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ project });
  } catch (err) {
    return safeError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const limit = rateLimit(`u:${auth.userId}`, RL_DELETE);
  if (!limit.ok) return rateLimitResponse(limit, RL_DELETE);

  // destructive operation: accept options via body only. Read unconditionally
  // because chunked encoding has no Content-Length header — gating on the
  // header would let a chunked DELETE silently bypass body-shaped intent.
  let deleteService = false;
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const r = await readLimitedJson(req, 1024);
    if (!r.ok) return r.response;
    const parsed = DeleteBody.safeParse(r.data);
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    deleteService = parsed.data.deleteService === true;
  }

  try {
    await deleteProject(id, { deleteRenderService: deleteService });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return safeError(err);
  }
}
