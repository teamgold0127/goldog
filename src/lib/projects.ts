import crypto from "crypto";
import { prisma } from "./db";
import { env } from "./env";
import * as gh from "./github";
import * as render from "./render";
import { getTemplate, type TemplateId } from "./templates";
import { toSlug } from "./slug";

export type CreateProjectInput = {
  name: string;
  description?: string;
  template: TemplateId;
  isPrivate?: boolean;
};

export type ProgressFn = (step: string, percent: number) => void | Promise<void>;

export async function createProject(
  input: CreateProjectInput,
  options: { onProgress?: ProgressFn } = {}
) {
  const progress: ProgressFn = options.onProgress ?? (() => {});

  const slug = toSlug(input.name);
  if (!slug) throw new Error("Project name must contain alphanumeric characters");

  const existing = await prisma.project.findUnique({ where: { slug } });
  if (existing) throw new Error(`Project with slug "${slug}" already exists`);

  const template = getTemplate(input.template);

  await progress("Creating GitHub repo", 5);
  let repo;
  try {
    repo = await gh.createRepo({
      name: slug,
      description: input.description,
      isPrivate: input.isPrivate,
    });
  } catch (err) {
    // do not expose the raw GitHub API response to the user — convert to a single meaningful message.
    const text = err instanceof Error ? err.message : String(err);
    if (/already exists/i.test(text)) {
      throw new Error(
        `A GitHub repository named "${slug}" already exists. Pick a different name or delete the existing repo and retry.`
      );
    }
    if (/rate limit/i.test(text)) {
      throw new Error("GitHub API rate limit exceeded. Try again shortly.");
    }
    if (/not found|not accessible/i.test(text)) {
      throw new Error(
        `Cannot access GITHUB_OWNER (${env().GITHUB_OWNER}). Verify your token scopes or the owner setting.`
      );
    }
    throw new Error(`Failed to create GitHub repo: ${text.slice(0, 200)}`);
  }

  const rollbackRepo = async (reason: string) => {
    console.error(`Rolling back repo ${repo.owner}/${repo.repo}: ${reason}`);
    try {
      await gh.deleteRepo(repo.owner, repo.repo);
    } catch (err) {
      console.error("Repo rollback failed:", err);
    }
  };

  const files = template.files(slug);
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const pct = 10 + Math.round((i / files.length) * 60);
      await progress(`Committing ${file.path}`, pct);
      await gh.commitFile({
        owner: repo.owner,
        repo: repo.repo,
        path: file.path,
        content: file.content,
        message: `chore: bootstrap ${file.path}`,
        branch: repo.defaultBranch,
      });
    }
  } catch (err) {
    await rollbackRepo("template bootstrap failed");
    throw err;
  }

  await progress("Creating Render service", 75);
  let service;
  try {
    service = await render.createStaticSite({
      name: slug,
      repo: repo.htmlUrl,
      branch: repo.defaultBranch,
      buildCommand: template.buildCommand,
      publishPath: template.publishPath,
      autoDeploy: true,
      pullRequestPreviewsEnabled: true,
    });
  } catch (err) {
    await rollbackRepo("Render service creation failed");
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("unfetchable") || message.includes("invalid")) {
      throw new Error(
        "Render could not fetch the repo. Connect GitHub to Render at " +
          "https://dashboard.render.com/settings#git-providers and grant access to this account/repo. " +
          "Private repos additionally require the Render GitHub App to be installed on the owner."
      );
    }
    throw err;
  }

  await progress("Saving project", 90);

  let project;
  try {
    project = await prisma.project.create({
      data: {
        name: input.name,
        slug,
        description: input.description,
        githubOwner: repo.owner,
        githubRepo: repo.repo,
        githubRepoUrl: repo.htmlUrl,
        defaultBranch: repo.defaultBranch,
        isPrivate: input.isPrivate ?? false,
        renderServiceId: service.id,
        renderDashUrl: render.dashboardUrl(service.id),
        publishedUrl: service.serviceDetails?.url ?? null,
        template: template.id,
        buildCommand: template.buildCommand,
        publishPath: template.publishPath,
      },
    });
  } catch (err) {
    // DB write failed → prevent orphaned external resources. Clean up Render service + GitHub repo.
    try {
      await render.deleteService(service.id);
    } catch (cleanupErr) {
      console.error("Render service rollback failed:", cleanupErr);
    }
    await rollbackRepo("DB project create failed");
    throw err;
  }

  const appUrl = env().NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    await progress("Registering push webhook", 95);
    const secret = crypto.randomBytes(24).toString("hex");
    let hookId: number | null = null;
    try {
      const hook = await gh.createPushWebhook({
        owner: repo.owner,
        repo: repo.repo,
        url: `${appUrl.replace(/\/$/, "")}/api/webhooks/github/${project.id}`,
        secret,
      });
      hookId = hook.id;
      await prisma.project.update({
        where: { id: project.id },
        data: {
          githubWebhookId: hook.id,
          githubWebhookSecret: secret,
        },
      });
    } catch (err) {
      // if the hook was registered on GitHub but the secret is absent in DB, all webhooks would return 401.
      // clean up the hook on the GitHub side to prevent a dangling state.
      if (hookId !== null) {
        try {
          await gh.deleteWebhook(repo.owner, repo.repo, hookId);
        } catch (cleanupErr) {
          console.error("GitHub webhook cleanup failed:", cleanupErr);
        }
      }
      console.warn("Failed to register GitHub webhook:", err);
    }
  }

  await progress("Done", 100);
  return project;
}

// Column allowlist for response serialization. The webhook *id* is safe to expose
// (GitHub already shows it in repo settings); the webhook *secret* must never leave
// the verification path and is intentionally absent from this select.
export const PROJECT_PUBLIC_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  githubOwner: true,
  githubRepo: true,
  githubRepoUrl: true,
  defaultBranch: true,
  isPrivate: true,
  renderServiceId: true,
  renderDashUrl: true,
  publishedUrl: true,
  githubWebhookId: true,
  pullRequestPreviewsEnabled: true,
  template: true,
  buildCommand: true,
  publishPath: true,
  rootDir: true,
  lastDeployId: true,
  lastDeployStatus: true,
  lastDeployedAt: true,
  lastCheckedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listProjects() {
  return prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    select: PROJECT_PUBLIC_SELECT,
  });
}

export async function getProject(id: string) {
  return prisma.project.findUnique({
    where: { id },
    select: {
      ...PROJECT_PUBLIC_SELECT,
      deployments: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });
}

export async function deleteProject(id: string, options: { deleteRenderService?: boolean } = {}) {
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) throw new Error("Project not found");

  if (project.githubWebhookId) {
    try {
      await gh.deleteWebhook(project.githubOwner, project.githubRepo, project.githubWebhookId);
    } catch (err) {
      console.warn("Failed to delete GitHub webhook:", err);
    }
  }

  if (options.deleteRenderService && project.renderServiceId) {
    try {
      await render.deleteService(project.renderServiceId);
    } catch (err) {
      console.error("Failed to delete Render service:", err);
    }
  }

  await prisma.project.delete({ where: { id } });
}
