import { NextRequest, NextResponse } from "next/server";
import IORedis from "ioredis";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { timingSafeEqualString } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Bearer-protected — prevents information disclosure when external monitors probe dependency state (DB/Redis).
// Public liveness is at /api/health; dependency readiness is here.
function authorize(req: NextRequest): boolean {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  if (!token) return false;
  return timingSafeEqualString(token, env().INTERNAL_CRON_TOKEN);
}

let probeRedis: IORedis | null = null;
function redis() {
  if (!probeRedis) {
    probeRedis = new IORedis(env().REDIS_URL, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 1500,
    });
    probeRedis.on("error", () => {
      // connection failure is handled in ping — if not caught here it becomes an unhandled error
    });
  }
  return probeRedis;
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms)
    ),
  ]);
}

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [dbRes, redisRes] = await Promise.allSettled([
    withTimeout(prisma.$queryRaw`SELECT 1`, 2000),
    withTimeout(redis().ping(), 2000),
  ]);

  const db = dbRes.status === "fulfilled";
  const cache = redisRes.status === "fulfilled";
  const ready = db && cache;

  return NextResponse.json(
    { status: ready ? "ready" : "degraded", db, redis: cache },
    { status: ready ? 200 : 503 }
  );
}
