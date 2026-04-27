import { Queue, Worker, type Job as BullJob } from "bullmq";
import IORedis from "ioredis";
import { env } from "./env";
import { prisma } from "./db";
import { createProject, type CreateProjectInput } from "./projects";
import { syncProject } from "./sync";

type CreateProjectJobPayload = {
  jobId: string;
  input: CreateProjectInput;
};

type SyncProjectJobPayload = {
  projectId: string;
  reason?: string;
};

let connection: IORedis | null = null;
let createProjectQueue: Queue<CreateProjectJobPayload> | null = null;
let syncProjectQueue: Queue<SyncProjectJobPayload> | null = null;
let workerStarted = false;
let syncWorkerStarted = false;

function getConnection() {
  if (!connection) {
    connection = new IORedis(env().REDIS_URL, { maxRetriesPerRequest: null });
  }
  return connection;
}

export function getCreateProjectQueue() {
  if (!createProjectQueue) {
    createProjectQueue = new Queue<CreateProjectJobPayload>("create-project", {
      connection: getConnection(),
    });
  }
  ensureWorker();
  return createProjectQueue;
}

function ensureWorker() {
  if (workerStarted) return;
  workerStarted = true;

  const worker = new Worker<CreateProjectJobPayload>(
    "create-project",
    async (bullJob: BullJob<CreateProjectJobPayload>) => {
      const { jobId, input } = bullJob.data;
      await prisma.job.update({
        where: { id: jobId },
        data: { status: "running", step: "Starting", progress: 1 },
      });

      const project = await createProject(input, {
        onProgress: async (step, percent) => {
          await prisma.job.update({
            where: { id: jobId },
            data: { step, progress: percent },
          });
        },
      });

      await prisma.job.update({
        where: { id: jobId },
        data: {
          status: "completed",
          step: "Done",
          progress: 100,
          projectId: project.id,
          result: { projectId: project.id },
        },
      });
    },
    { connection: getConnection(), concurrency: 2 }
  );

  worker.on("failed", async (bullJob, err) => {
    if (!bullJob) return;
    try {
      await prisma.job.update({
        where: { id: bullJob.data.jobId },
        data: { status: "failed", error: err.message },
      });
    } catch (e) {
      console.error("Failed to record job failure:", e);
    }
  });

  worker.on("error", (err) => {
    console.error("Queue worker error:", err);
  });
}

export async function enqueueCreateProject(input: CreateProjectInput) {
  const job = await prisma.job.create({
    data: {
      queue: "create-project",
      status: "pending",
      payload: input as unknown as object,
    },
  });

  const queue = getCreateProjectQueue();
  await queue.add("create-project", { jobId: job.id, input }, { removeOnComplete: 100, removeOnFail: 100 });
  return job;
}

export function getSyncProjectQueue() {
  if (!syncProjectQueue) {
    syncProjectQueue = new Queue<SyncProjectJobPayload>("sync-project", {
      connection: getConnection(),
    });
  }
  ensureSyncWorker();
  return syncProjectQueue;
}

function ensureSyncWorker() {
  if (syncWorkerStarted) return;
  syncWorkerStarted = true;

  const worker = new Worker<SyncProjectJobPayload>(
    "sync-project",
    async (bullJob: BullJob<SyncProjectJobPayload>) => {
      await syncProject(bullJob.data.projectId);
    },
    { connection: getConnection(), concurrency: 4 }
  );

  worker.on("failed", (bullJob, err) => {
    console.error(`sync-project failed (${bullJob?.data.projectId}):`, err.message);
  });
  worker.on("error", (err) => {
    console.error("sync-project worker error:", err);
  });
}

export async function enqueueSyncProject(projectId: string, reason?: string) {
  const queue = getSyncProjectQueue();
  // debounce bursting webhooks for the same project — deduplicate via jobId + 3-second delay
  await queue.add(
    "sync-project",
    { projectId, reason },
    {
      jobId: `sync:${projectId}`,
      delay: 3_000,
      removeOnComplete: 200,
      removeOnFail: 200,
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
    }
  );
}
