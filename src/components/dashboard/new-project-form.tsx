"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TEMPLATES, type TemplateId } from "@/lib/templates";
import { toSlug } from "@/lib/slug";

type JobResponse = {
  job: {
    id: string;
    status: "pending" | "running" | "completed" | "failed";
    progress: number;
    step: string | null;
    projectId: string | null;
    error: string | null;
  };
};

export function NewProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState<TemplateId>("vite-react");
  const [isPrivate, setIsPrivate] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const slug = toSlug(name);

  const create = useMutation({
    mutationFn: async () => {
      setError(null);
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          template,
          isPrivate,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed to start project creation");
      return body.jobId as string;
    },
    onSuccess: (id) => setJobId(id),
    onError: (err: Error) => setError(err.message),
  });

  const jobQuery = useQuery({
    queryKey: ["jobs", jobId],
    queryFn: async (): Promise<JobResponse> => {
      const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load job status");
      return res.json();
    },
    enabled: !!jobId,
    refetchInterval: (q) => {
      const s = q.state.data?.job.status;
      return s === "completed" || s === "failed" ? false : 1000;
    },
  });

  const job = jobQuery.data?.job;

  useEffect(() => {
    if (job?.status === "completed" && job.projectId) {
      router.push(`/projects/${job.projectId}`);
    }
    if (job?.status === "failed" && job.error) {
      setError(job.error);
    }
  }, [job?.status, job?.projectId, job?.error, router]);

  const isBusy =
    create.isPending ||
    job?.status === "pending" ||
    job?.status === "running";
  const canSubmit = name.trim().length > 0 && slug.length > 0 && !isBusy;

  return (
    <div className="container py-10 max-w-2xl space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> Back
        </Link>
      </div>
      <header>
        <h1 className="text-3xl font-bold">New project</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Creates a GitHub repo, commits the template files, and registers a Render static site.
          Every subsequent push triggers a Render build automatically.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) create.mutate();
        }}
        className="space-y-6"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="my-awesome-app"
            disabled={isBusy}
            required
          />
          {name && (
            <div className="text-xs text-muted-foreground">
              Used as repo and service slug: <code>{slug}</code>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description (optional)</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this site for?"
            rows={3}
            disabled={isBusy}
          />
        </div>

        <div className="space-y-2">
          <Label>Template</Label>
          <div className="grid gap-2">
            {Object.values(TEMPLATES).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTemplate(t.id)}
                disabled={isBusy}
                className={`text-left rounded-lg border p-4 transition-colors disabled:opacity-60 ${
                  template === t.id
                    ? "border-primary bg-primary/5"
                    : "hover:border-primary/40"
                }`}
              >
                <div className="font-medium">{t.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">{t.description}</div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Build: <code>{t.buildCommand || "(none)"}</code> · Publish:{" "}
                  <code>{t.publishPath}</code>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <input
              id="private"
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              disabled={isBusy}
              className="h-4 w-4"
            />
            <Label htmlFor="private" className="cursor-pointer">
              Private repository
            </Label>
          </div>
          <p className="text-xs text-muted-foreground">
            Requires Render to be connected to GitHub (Account Settings → Git Providers).
            For private repos you must also install the Render GitHub App on your account.
          </p>
        </div>

        {job && isBusy && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{job.step ?? "Starting"}</span>
                <span className="text-muted-foreground">{job.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(1, job.progress))}%` }}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {error && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="p-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={!canSubmit}>
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {isBusy ? "Working…" : "Create project"}
          </Button>
          <Button variant="outline" type="button" asChild disabled={isBusy}>
            <Link href="/">Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
