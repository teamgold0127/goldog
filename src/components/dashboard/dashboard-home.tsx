"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Summary } from "./summary";
import { ProjectCard } from "./project-card";
import {
  isBuildingStatus,
  isFailedStatus,
  isHealthyStatus,
  isSuspendedStatus,
} from "@/lib/sync";
import type { ListProjectsResponse } from "@/types/api";

async function fetchProjects(): Promise<ListProjectsResponse> {
  const res = await fetch("/api/projects", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load projects");
  return res.json();
}

export function DashboardHome() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["projects"],
    queryFn: fetchProjects,
    refetchInterval: 30_000,
  });

  const projects = data?.projects ?? [];
  const live = projects.filter((p) => isHealthyStatus(p.lastDeployStatus)).length;
  const building = projects.filter((p) => isBuildingStatus(p.lastDeployStatus)).length;
  const failed = projects.filter((p) => isFailedStatus(p.lastDeployStatus)).length;
  const suspended = projects.filter((p) => isSuspendedStatus(p.lastDeployStatus)).length;

  return (
    <div className="container py-10 space-y-8">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Image
            src="/goldog.png"
            alt="Goldog logo"
            width={64}
            height={64}
            priority
            className="h-16 w-16 rounded-full ring-2 ring-border shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-3xl font-bold">Goldog</h1>
            <p className="text-sm text-muted-foreground truncate">
              Deploy static sites to Render from your phone.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" asChild>
            <Link href="/projects/new">
              <Plus className="h-4 w-4" /> New project
            </Link>
          </Button>
        </div>
      </header>

      <Summary
        total={projects.length}
        live={live}
        building={building}
        failed={failed}
        suspended={suspended}
      />

      {isLoading ? (
        <div className="text-muted-foreground">Loading…</div>
      ) : projects.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <div className="text-sm text-muted-foreground">No projects yet.</div>
          <Button className="mt-4" asChild>
            <Link href="/projects/new">
              <Plus className="h-4 w-4" /> Create your first project
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
