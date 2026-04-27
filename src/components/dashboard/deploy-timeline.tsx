"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, GitPullRequest, Rewind } from "lucide-react";
import type { Deployment } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "./status-badge";

function formatDuration(start?: Date | string | null, end?: Date | string | null) {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const secs = Math.round((e - s) / 1000);
  if (secs < 60) return `${secs}s`;
  return `${Math.floor(secs / 60)}m ${secs % 60}s`;
}

function formatDate(value?: Date | string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

export function DeployTimeline({
  projectId,
  deployments,
  currentDeployId,
}: {
  projectId: string;
  deployments: Deployment[];
  currentDeployId: string | null | undefined;
}) {
  const qc = useQueryClient();

  const promote = useMutation({
    mutationFn: async (deployId: string) => {
      const res = await fetch(
        `/api/projects/${projectId}/deployments/${deployId}/promote`,
        { method: "POST" }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Rollback failed");
      }
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects", projectId] }),
  });

  if (deployments.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No deploys yet. Push a commit to trigger the first build.
      </div>
    );
  }

  return (
    <div className="rounded-lg border divide-y">
      {deployments.map((d) => {
        const duration = formatDuration(d.startedAt, d.finishedAt);
        const isCurrent = currentDeployId === d.renderDeployId;
        const canPromote = d.status === "live" && !isCurrent;
        return (
          <div key={d.id} className="p-4 flex items-start gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <StatusBadge status={d.status} />
                {d.pullRequestId && (
                  <Badge variant="info" className="inline-flex items-center gap-1">
                    <GitPullRequest className="h-3 w-3" /> PR #{d.pullRequestId}
                  </Badge>
                )}
                {d.commit && (
                  <code className="text-xs text-muted-foreground">
                    {d.commit.slice(0, 7)}
                  </code>
                )}
                {d.triggeredBy && (
                  <span className="text-xs text-muted-foreground">· {d.triggeredBy}</span>
                )}
                {isCurrent && (
                  <span className="text-xs text-emerald-400">· Current</span>
                )}
              </div>
              <div className="text-sm truncate">
                {d.commitMessage ?? (
                  <span className="text-muted-foreground">(no commit message)</span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{formatDate(d.createdAt)}</span>
                {duration && <span>· {duration}</span>}
                {d.previewUrl && (
                  <a
                    href={d.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" /> Preview
                  </a>
                )}
                {d.pullRequestUrl && (
                  <a
                    href={d.pullRequestUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <GitPullRequest className="h-3 w-3" /> View PR
                  </a>
                )}
              </div>
            </div>
            {canPromote && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    confirm(
                      "Roll back to this deploy? Render will revert the site to this commit."
                    )
                  ) {
                    promote.mutate(d.renderDeployId);
                  }
                }}
                disabled={promote.isPending}
              >
                <Rewind className="h-3 w-3" /> Roll back to this
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
