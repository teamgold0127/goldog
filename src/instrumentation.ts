// Next.js 15 server bootstrap hook — runs once per cold start. Pre-warms
// the BullMQ workers so the first API request does not wait for a lazy boot.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getCreateProjectQueue, getSyncProjectQueue } = await import("./lib/queue");
  getCreateProjectQueue();
  getSyncProjectQueue();
}
