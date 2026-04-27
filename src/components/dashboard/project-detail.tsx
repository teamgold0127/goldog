"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  Github,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "./status-badge";
import { DeployTimeline } from "./deploy-timeline";
import { LogsViewer } from "./logs-viewer";
import { isBuildingStatus, isSuspendedStatus } from "@/lib/sync";
import type { GetProjectResponse } from "@/types/api";
import { useRouter } from "next/navigation";

async function fetchProject(id: string): Promise<GetProjectResponse> {
  const res = await fetch(`/api/projects/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load project");
  return res.json();
}

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["projects", id],
    queryFn: () => fetchProject(id),
    refetchInterval: (query) => {
      const p = query.state.data?.project;
      return p && isBuildingStatus(p.lastDeployStatus) ? 5_000 : 20_000;
    },
  });

  const showError = (e: unknown) =>
    alert(e instanceof Error ? e.message : "Action failed");

  const sync = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}/sync`, { method: "POST" });
      if (!res.ok) throw new Error("Sync failed");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", id] }),
    onError: showError,
  });

  const redeploy = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}/redeploy`, { method: "POST" });
      if (!res.ok) throw new Error("Redeploy failed");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", id] }),
    onError: showError,
  });

  const suspend = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}/suspend`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Suspend failed");
      }
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", id] }),
    onError: showError,
  });

  const resume = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}/resume`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Resume failed");
      }
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", id] }),
    onError: showError,
  });

  const del = useMutation({
    mutationFn: async (deleteService: boolean) => {
      const res = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteService }),
      });
      if (!res.ok) throw new Error("Delete failed");
      return res.json();
    },
    onSuccess: () => router.push("/"),
    onError: showError,
  });

  const togglePrPreviews = useMutation({
    mutationFn: async (enabled: boolean) => {
      const res = await fetch(`/api/projects/${id}/pr-previews`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Update failed");
      }
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", id] }),
    onError: showError,
  });

  if (isLoading) return <div className="container py-10">Loading…</div>;
  if (!data?.project) return <div className="container py-10">Project not found</div>;

  const p = data.project;

  return (
    <div className="container py-10 space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> Back
        </Link>
      </div>

      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold truncate">{p.name}</h1>
            <StatusBadge status={p.lastDeployStatus} />
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            {p.description ?? "No description"}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            {p.publishedUrl && (
              <a
                href={p.publishedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3" /> {p.publishedUrl}
              </a>
            )}
            <a
              href={p.githubRepoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Github className="h-3 w-3" /> GitHub repo
            </a>
            {p.renderDashUrl && (
              <a
                href={p.renderDashUrl}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground"
              >
                Render dashboard
              </a>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => sync.mutate()}
            disabled={sync.isPending}
          >
            <RefreshCw className={`h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} />
            Sync
          </Button>
          <Button size="sm" onClick={() => redeploy.mutate()} disabled={redeploy.isPending}>
            <Rocket className="h-4 w-4" /> Redeploy
          </Button>
          {isSuspendedStatus(p.lastDeployStatus) ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => resume.mutate()}
              disabled={resume.isPending}
            >
              <Play className="h-4 w-4" /> Resume
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (
                  confirm(
                    "Suspend this site? Visitors will see Render's suspension page until you resume it."
                  )
                ) {
                  suspend.mutate();
                }
              }}
              disabled={suspend.isPending}
            >
              <Pause className="h-4 w-4" /> Suspend
            </Button>
          )}
          <Button
            variant="destructive"
            size="sm"
            aria-label="Delete project"
            onClick={() => {
              if (
                confirm(
                  "Delete this project? The Render service will be DELETED. The GitHub repository will be preserved."
                )
              ) {
                del.mutate(true);
              }
            }}
            disabled={del.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Template</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-base">{p.template}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              {p.buildCommand || "(no build command)"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Last deploy</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-base">
              {p.lastDeployedAt
                ? new Date(p.lastDeployedAt).toLocaleString()
                : "—"}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Branch: {p.defaultBranch}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Last checked</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-base">
              {p.lastCheckedAt ? new Date(p.lastCheckedAt).toLocaleString() : "—"}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {p.githubWebhookId
                ? "Push webhook active"
                : `Auto-syncs every ${isBuildingStatus(p.lastDeployStatus) ? "5s" : "20s"}`}
            </div>
          </CardContent>
        </Card>
      </div>

      {(() => {
        const prDeploys = p.deployments.filter((d) => d.pullRequestId);
        const latestByPr = new Map<number, typeof p.deployments[number]>();
        for (const d of prDeploys) {
          const prev = latestByPr.get(d.pullRequestId!);
          if (!prev || new Date(d.createdAt) > new Date(prev.createdAt)) {
            latestByPr.set(d.pullRequestId!, d);
          }
        }
        const active = [...latestByPr.values()];
        return (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">PR previews</h2>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={p.pullRequestPreviewsEnabled}
                  onChange={(e) => togglePrPreviews.mutate(e.target.checked)}
                  disabled={togglePrPreviews.isPending}
                  className="h-4 w-4"
                />
                <span className="text-muted-foreground">
                  {p.pullRequestPreviewsEnabled ? "Enabled" : "Disabled"}
                </span>
              </label>
            </div>
            {active.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {p.pullRequestPreviewsEnabled
                  ? "No open PR previews yet. Open a pull request and the per-PR URL will appear here."
                  : "PR previews are disabled. Enable to auto-deploy every pull request."}
              </div>
            ) : (
              <div className="rounded-lg border divide-y">
                {active.map((d) => (
                  <div key={d.id} className="p-4 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={d.status} />
                        <span className="font-medium">PR #{d.pullRequestId}</span>
                      </div>
                      <div className="mt-1 text-sm truncate">
                        {d.commitMessage ?? <span className="text-muted-foreground">(no message)</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      {d.previewUrl && (
                        <a
                          href={d.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline"
                        >
                          Open preview
                        </a>
                      )}
                      {d.pullRequestUrl && (
                        <a
                          href={d.pullRequestUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          View PR
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      <div>
        <h2 className="mb-3 text-lg font-semibold">Live logs</h2>
        <LogsViewer projectId={p.id} />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Deploy history</h2>
        <DeployTimeline
          projectId={p.id}
          deployments={p.deployments}
          currentDeployId={p.lastDeployId}
        />
      </div>
    </div>
  );
}
