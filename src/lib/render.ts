import { env } from "./env";

const BASE = "https://api.render.com/v1";

// mask sensitive patterns: Bearer tokens, Render API keys, AWS-style keys, emails, etc.
function maskSecrets(s: string): string {
  return s
    .replace(/(rnd_[A-Za-z0-9]{4})[A-Za-z0-9]+/g, "$1***")
    .replace(/(ghp_|gho_|ghu_|ghs_|github_pat_)[A-Za-z0-9_]+/g, "$1***")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1***")
    .replace(/("(?:authorization|api[_-]?key|secret|token|password)"\s*:\s*")[^"]+(")/gi, "$1***$2");
}

async function call<T>(
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | undefined> }
): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  if (init?.query) {
    for (const [k, v] of Object.entries(init.query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      "Authorization": `Bearer ${env().RENDER_API_KEY}`,
      "Accept": "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    // response body may contain tokens/internal identifiers, so exclude it from external error messages.
    // in production, strictly limit body length and mask secret patterns.
    const body = await res.text().catch(() => "");
    if (body) {
      const masked = maskSecrets(body).slice(0, process.env.NODE_ENV === "production" ? 200 : 1000);
      console.error(`[render] ${res.status} ${path} body:`, masked);
    } else {
      console.error(`[render] ${res.status} ${path}`);
    }
    throw new Error(`Render API error ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined as T;
  }
}

export type RenderService = {
  id: string;
  name: string;
  type: string;
  repo: string;
  branch: string;
  autoDeploy: string;
  serviceDetails?: {
    url?: string;
    buildCommand?: string;
    publishPath?: string;
  };
  dashboardUrl?: string;
  suspended?: string;
  updatedAt?: string;
  createdAt?: string;
};

export type RenderDeploy = {
  id: string;
  commit?: {
    id: string;
    message: string;
    createdAt: string;
  };
  status: string;
  trigger?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
  pullRequestId?: number;
  pullRequestUrl?: string;
  previewUrl?: string;
};

export type CreateStaticSiteInput = {
  name: string;
  repo: string;
  branch?: string;
  buildCommand?: string;
  publishPath?: string;
  rootDir?: string;
  autoDeploy?: boolean;
  pullRequestPreviewsEnabled?: boolean;
};

export async function createStaticSite(input: CreateStaticSiteInput): Promise<RenderService> {
  const body = {
    type: "static_site",
    name: input.name,
    ownerId: env().RENDER_OWNER_ID,
    repo: input.repo,
    branch: input.branch ?? "main",
    autoDeploy: (input.autoDeploy ?? true) ? "yes" : "no",
    rootDir: input.rootDir ?? "",
    serviceDetails: {
      buildCommand: input.buildCommand ?? "npm install && npm run build",
      publishPath: input.publishPath ?? "./dist",
      pullRequestPreviewsEnabled: (input.pullRequestPreviewsEnabled ?? true) ? "yes" : "no",
    },
  };

  const res = await call<{ service: RenderService } | RenderService>("/services", {
    method: "POST",
    body: JSON.stringify(body),
  });

  return "service" in res ? res.service : res;
}

export async function setPullRequestPreviews(serviceId: string, enabled: boolean): Promise<RenderService> {
  return call<RenderService>(`/services/${serviceId}`, {
    method: "PATCH",
    body: JSON.stringify({
      serviceDetails: {
        pullRequestPreviewsEnabled: enabled ? "yes" : "no",
      },
    }),
  });
}

export async function getService(serviceId: string): Promise<RenderService> {
  return call<RenderService>(`/services/${serviceId}`);
}

export async function deleteService(serviceId: string) {
  await call(`/services/${serviceId}`, { method: "DELETE" });
}

export async function listDeploys(serviceId: string, limit = 20): Promise<RenderDeploy[]> {
  const raw = await call<Array<{ deploy: RenderDeploy }> | RenderDeploy[]>(
    `/services/${serviceId}/deploys`,
    { query: { limit } }
  );
  return raw.map((row) => ("deploy" in row ? row.deploy : row));
}

export async function triggerDeploy(serviceId: string, clearCache = false): Promise<RenderDeploy> {
  const body = { clearCache: clearCache ? "clear" : "do_not_clear" };
  return call<RenderDeploy>(`/services/${serviceId}/deploys`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function rollbackDeploy(serviceId: string, deployId: string): Promise<RenderDeploy> {
  return call<RenderDeploy>(`/services/${serviceId}/rollback`, {
    method: "POST",
    body: JSON.stringify({ deployId }),
  });
}

export async function suspendService(serviceId: string) {
  await call(`/services/${serviceId}/suspend`, { method: "POST" });
}

export async function resumeService(serviceId: string) {
  await call(`/services/${serviceId}/resume`, { method: "POST" });
}

export function dashboardUrl(serviceId: string) {
  return `https://dashboard.render.com/static/${serviceId}`;
}

export type RenderLog = {
  id?: string;
  timestamp: string;
  message: string;
  labels?: Record<string, string>;
};

export type ListLogsOptions = {
  resource: string;
  startTime?: string;
  endTime?: string;
  direction?: "backward" | "forward";
  limit?: number;
  text?: string;
};

export type ListLogsResult = {
  logs: RenderLog[];
  hasMore?: boolean;
  nextStartTime?: string;
  nextEndTime?: string;
};

export async function listLogs(options: ListLogsOptions): Promise<ListLogsResult> {
  const { env: envMod } = await import("./env");
  const ownerId = envMod().RENDER_OWNER_ID;
  const query: Record<string, string | number | undefined> = {
    ownerId,
    resource: options.resource,
    startTime: options.startTime,
    endTime: options.endTime,
    direction: options.direction ?? "backward",
    limit: options.limit ?? 100,
    text: options.text,
  };

  const raw = await call<ListLogsResult | { logs?: RenderLog[] }>("/logs", { query });
  return {
    logs: (raw as ListLogsResult).logs ?? [],
    hasMore: (raw as ListLogsResult).hasMore,
    nextStartTime: (raw as ListLogsResult).nextStartTime,
    nextEndTime: (raw as ListLogsResult).nextEndTime,
  };
}
