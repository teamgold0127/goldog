import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { listLogs, type RenderLog } from "@/lib/render";
import { isValidId, rateLimit, requireAuth } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RL = { scope: "logs-sse", max: 30, windowMs: 60_000 };

function encode(event: string, data: unknown) {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  return new TextEncoder().encode(`event: ${event}\ndata: ${payload}\n\n`);
}

const SSE_HEADERS: HeadersInit = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-store, no-cache, no-transform, must-revalidate",
  "X-Content-Type-Options": "nosniff",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  if (!isValidId(id)) {
    return new Response(JSON.stringify({ error: "Invalid id" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const limit = rateLimit(`u:${auth.userId}:${id}`, RL);
  if (!limit.ok) {
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !project.renderServiceId) {
    return new Response(JSON.stringify({ error: "Project not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const resource = project.renderServiceId;
  const seen = new Set<string>();
  const SEEN_MAX = 2000;
  const logKey = (l: RenderLog) => l.id ?? `${l.timestamp}|${l.message}`;
  const remember = (key: string) => {
    seen.add(key);
    if (seen.size > SEEN_MAX) {
      const trim = seen.size - SEEN_MAX;
      let i = 0;
      for (const k of seen) {
        seen.delete(k);
        if (++i >= trim) break;
      }
    }
  };

  let cancelled = false;
  let interval: ReturnType<typeof setInterval> | null = null;
  const teardown = () => {
    cancelled = true;
    if (interval) {
      clearInterval(interval);
      interval = null;
    }
  };
  req.signal.addEventListener("abort", teardown);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encode("ready", { serviceId: resource }));

      try {
        const initial = await listLogs({ resource, direction: "backward", limit: 100 });
        const logs = [...initial.logs].reverse();
        for (const log of logs) {
          const key = logKey(log);
          if (seen.has(key)) continue;
          remember(key);
          controller.enqueue(encode("log", log));
        }
      } catch {
        controller.enqueue(encode("error", { message: "log fetch failed" }));
      }

      const safeEnqueue = (chunk: Uint8Array) => {
        if (cancelled) return;
        try {
          controller.enqueue(chunk);
        } catch {
          cancelled = true;
        }
      };

      const poll = async () => {
        if (cancelled) return;
        try {
          const res = await listLogs({ resource, direction: "backward", limit: 100 });
          if (cancelled) return;
          const fresh = [...res.logs].reverse();
          for (const log of fresh) {
            const key = logKey(log);
            if (seen.has(key)) continue;
            remember(key);
            safeEnqueue(encode("log", log));
          }
          safeEnqueue(encode("ping", { t: Date.now() }));
        } catch {
          safeEnqueue(encode("error", { message: "log fetch failed" }));
        }
      };

      interval = setInterval(poll, 3000);
      // guard against the stream starting when already aborted
      if (cancelled) teardown();
    },
    // ReadableStream.cancel() path (abort not fired) — prevent interval leak
    cancel() {
      teardown();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
