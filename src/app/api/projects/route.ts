import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listProjects } from "@/lib/projects";
import { enqueueCreateProject } from "@/lib/queue";
import {
  getClientIp,
  rateLimit,
  rateLimitResponse,
  readLimitedJson,
  requireAuth,
  safeError,
} from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL_READ = { scope: "projects-read", max: 120, windowMs: 60_000 };
const RL_WRITE = { scope: "projects-write", max: 10, windowMs: 60_000 };

const CreateSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(60)
      // allow only characters safe for GitHub repo and Render service names
      .regex(/^[A-Za-z0-9 _.-]+$/, "name has invalid characters"),
    description: z.string().max(500).optional(),
    template: z.enum(["vite-react", "vite-vanilla", "static-html"]),
    isPrivate: z.boolean().optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const limit = rateLimit(`u:${auth.userId}`, RL_READ);
  if (!limit.ok) return rateLimitResponse(limit, RL_READ);
  try {
    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (err) {
    return safeError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const limit = rateLimit(`u:${auth.userId}:${getClientIp(req)}`, RL_WRITE);
  if (!limit.ok) return rateLimitResponse(limit, RL_WRITE);

  const body = await readLimitedJson(req, 16 * 1024); // 16KB
  if (!body.ok) return body.response;

  const parsed = CreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const job = await enqueueCreateProject(parsed.data);
    return NextResponse.json({ jobId: job.id }, { status: 202 });
  } catch (err) {
    return safeError(err);
  }
}
