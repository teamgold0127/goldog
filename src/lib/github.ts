import { Octokit } from "@octokit/rest";
import { createAppAuth } from "@octokit/auth-app";
import { env } from "./env";

let cached: Octokit | null = null;

function buildClient(): Octokit {
  const e = env();
  const hasApp = !!(e.GITHUB_APP_ID && e.GITHUB_APP_PRIVATE_KEY && e.GITHUB_APP_INSTALLATION_ID);
  const hasPat = !!e.GITHUB_TOKEN;

  if (hasApp) {
    return new Octokit({
      authStrategy: createAppAuth,
      auth: {
        appId: e.GITHUB_APP_ID,
        privateKey: e.GITHUB_APP_PRIVATE_KEY!.replace(/\\n/g, "\n"),
        installationId: Number(e.GITHUB_APP_INSTALLATION_ID),
      },
    });
  }

  if (hasPat) {
    return new Octokit({ auth: e.GITHUB_TOKEN });
  }

  throw new Error(
    "No GitHub credentials configured. Set GITHUB_TOKEN, or all of GITHUB_APP_ID/GITHUB_APP_PRIVATE_KEY/GITHUB_APP_INSTALLATION_ID."
  );
}

function client() {
  if (!cached) cached = buildClient();
  return cached;
}

export function githubAuthMode(): "app" | "pat" | "none" {
  const e = env();
  if (e.GITHUB_APP_ID && e.GITHUB_APP_PRIVATE_KEY && e.GITHUB_APP_INSTALLATION_ID) return "app";
  if (e.GITHUB_TOKEN) return "pat";
  return "none";
}

export type CreateRepoInput = {
  name: string;
  description?: string;
  isPrivate?: boolean;
};

export type CreateRepoResult = {
  owner: string;
  repo: string;
  htmlUrl: string;
  cloneUrl: string;
  defaultBranch: string;
};

export async function createRepo(input: CreateRepoInput): Promise<CreateRepoResult> {
  const gh = client();
  const owner = env().GITHUB_OWNER;

  const { data: me } = await gh.users.getAuthenticated();
  const isOrg = me.login.toLowerCase() !== owner.toLowerCase();

  const { data } = isOrg
    ? await gh.repos.createInOrg({
        org: owner,
        name: input.name,
        description: input.description,
        private: input.isPrivate ?? false,
        auto_init: true,
      })
    : await gh.repos.createForAuthenticatedUser({
        name: input.name,
        description: input.description,
        private: input.isPrivate ?? false,
        auto_init: true,
      });

  return {
    owner: data.owner.login,
    repo: data.name,
    htmlUrl: data.html_url,
    cloneUrl: data.clone_url,
    defaultBranch: data.default_branch,
  };
}

export async function deleteRepo(owner: string, repo: string) {
  await client().repos.delete({ owner, repo });
}

export async function getRepo(owner: string, repo: string) {
  const { data } = await client().repos.get({ owner, repo });
  return data;
}

export async function commitFile(params: {
  owner: string;
  repo: string;
  path: string;
  content: string;
  message: string;
  branch?: string;
}) {
  const gh = client();
  const { owner, repo, path, content, message, branch } = params;

  let sha: string | undefined;
  try {
    const { data } = await gh.repos.getContent({ owner, repo, path, ref: branch });
    if (!Array.isArray(data) && "sha" in data) sha = data.sha;
  } catch {
    sha = undefined;
  }

  await gh.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message,
    content: Buffer.from(content, "utf-8").toString("base64"),
    branch,
    sha,
  });
}

export async function createPushWebhook(params: {
  owner: string;
  repo: string;
  url: string;
  secret: string;
}) {
  const { data } = await client().repos.createWebhook({
    owner: params.owner,
    repo: params.repo,
    config: {
      url: params.url,
      content_type: "json",
      secret: params.secret,
      insecure_ssl: "0",
    },
    events: ["push", "pull_request"],
    active: true,
  });
  return { id: data.id };
}

export async function deleteWebhook(owner: string, repo: string, hookId: number) {
  await client().repos.deleteWebhook({ owner, repo, hook_id: hookId });
}

export async function getLatestCommit(owner: string, repo: string, branch = "main") {
  const { data } = await client().repos.getBranch({ owner, repo, branch });
  return {
    sha: data.commit.sha,
    message: data.commit.commit.message,
    author: data.commit.commit.author?.name ?? null,
    date: data.commit.commit.author?.date ?? null,
  };
}
