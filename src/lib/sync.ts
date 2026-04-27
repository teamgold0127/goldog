import { prisma } from "./db";
import { PROJECT_PUBLIC_SELECT } from "./projects";
import * as render from "./render";

const STATUS_LABELS: Record<string, string> = {
  created: "Created",
  build_in_progress: "Building",
  update_in_progress: "Deploying",
  live: "Live",
  deactivated: "Deactivated",
  suspended: "Suspended",
  build_failed: "Build failed",
  update_failed: "Deploy failed",
  canceled: "Canceled",
};

export function statusLabel(status: string | null | undefined): string {
  if (!status) return "Unknown";
  return STATUS_LABELS[status] ?? status;
}

export function isBuildingStatus(status: string | null | undefined): boolean {
  return (
    status === "build_in_progress" ||
    status === "update_in_progress" ||
    status === "created"
  );
}

export function isHealthyStatus(status: string | null | undefined): boolean {
  return status === "live";
}

export function isFailedStatus(status: string | null | undefined): boolean {
  return status === "build_failed" || status === "update_failed";
}

export function isSuspendedStatus(status: string | null | undefined): boolean {
  return status === "suspended" || status === "deactivated";
}

export async function syncProject(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project || !project.renderServiceId) return null;

  const [service, deploys] = await Promise.all([
    render.getService(project.renderServiceId).catch(() => null),
    render.listDeploys(project.renderServiceId, 20).catch(() => [] as render.RenderDeploy[]),
  ]);

  if (deploys.length > 0) {
    // parallelize upserts. Since renderDeployId is unique, races on the same d.id are
    // serialized at the DB level, and different d.id values have no contention.
    await Promise.all(
      deploys.map((d) =>
        prisma.deployment.upsert({
          where: { renderDeployId: d.id },
          create: {
            projectId: project.id,
            renderDeployId: d.id,
            status: d.status,
            commit: d.commit?.id ?? null,
            commitMessage: d.commit?.message ?? null,
            triggeredBy: d.trigger ?? null,
            startedAt: d.startedAt ? new Date(d.startedAt) : null,
            finishedAt: d.finishedAt ? new Date(d.finishedAt) : null,
            pullRequestId: d.pullRequestId ?? null,
            pullRequestUrl: d.pullRequestUrl ?? null,
            previewUrl: d.previewUrl ?? null,
            createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
          },
          update: {
            status: d.status,
            commit: d.commit?.id ?? null,
            commitMessage: d.commit?.message ?? null,
            triggeredBy: d.trigger ?? null,
            startedAt: d.startedAt ? new Date(d.startedAt) : null,
            finishedAt: d.finishedAt ? new Date(d.finishedAt) : null,
            pullRequestId: d.pullRequestId ?? null,
            pullRequestUrl: d.pullRequestUrl ?? null,
            previewUrl: d.previewUrl ?? null,
          },
        })
      )
    );
  }

  const latest = deploys[0];

  // Service-level suspend state lives on the service object, not on a deploy.
  // Surface it through lastDeployStatus so the UI's Suspend/Resume toggle works.
  // Special case on resume with no deploys yet: don't fall back to the stale
  // "suspended" value, otherwise the toggle stays stuck on Resume forever.
  const isSuspended = service?.suspended === "suspended";
  const prevWasSuspended = project.lastDeployStatus === "suspended";
  const effectiveStatus = isSuspended
    ? "suspended"
    : (latest?.status ?? (prevWasSuspended ? "live" : project.lastDeployStatus));

  return prisma.project.update({
    where: { id: project.id },
    data: {
      publishedUrl: service?.serviceDetails?.url ?? project.publishedUrl,
      lastDeployId: latest?.id ?? project.lastDeployId,
      lastDeployStatus: effectiveStatus,
      lastDeployedAt: latest?.finishedAt
        ? new Date(latest.finishedAt)
        : latest?.createdAt
          ? new Date(latest.createdAt)
          : project.lastDeployedAt,
      lastCheckedAt: new Date(),
    },
    select: PROJECT_PUBLIC_SELECT,
  });
}

export async function syncAllProjects() {
  const projects = await prisma.project.findMany({
    where: { renderServiceId: { not: null } },
    select: { id: true },
  });

  const results = await Promise.allSettled(projects.map((p) => syncProject(p.id)));
  return {
    total: projects.length,
    ok: results.filter((r) => r.status === "fulfilled").length,
    failed: results.filter((r) => r.status === "rejected").length,
  };
}
