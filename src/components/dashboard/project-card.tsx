import Link from "next/link";
import { ExternalLink, Github } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "./status-badge";
import type { ProjectListItem } from "@/types/api";

function formatRelative(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  const diff = Date.now() - date.getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.round(hr / 24);
  return `${d}d ago`;
}

export function ProjectCard({ project }: { project: ProjectListItem }) {
  return (
    <Card className="relative hover:border-primary/40 transition-colors">
      <Link
        href={`/projects/${project.id}`}
        aria-label={`Open ${project.name}`}
        className="absolute inset-0 z-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <CardContent className="relative z-10 p-4 space-y-2 pointer-events-none">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-semibold leading-tight">
              {project.name}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">{project.slug}</div>
          </div>
          <StatusBadge status={project.lastDeployStatus} />
        </div>
        {project.description && (
          <div className="text-sm text-muted-foreground line-clamp-1">
            {project.description}
          </div>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{project.template}</span>
          <span>·</span>
          <span>deployed {formatRelative(project.lastDeployedAt)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1 pointer-events-auto">
          {project.publishedUrl && (
            <a
              href={project.publishedUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3 w-3" /> Open
            </a>
          )}
          <a
            href={project.githubRepoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <Github className="h-3 w-3" /> Repo
          </a>
          {project.renderDashUrl && (
            <a
              href={project.renderDashUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 text-xs text-muted-foreground hover:text-foreground"
            >
              Render
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
