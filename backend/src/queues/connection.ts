import type { ConnectionOptions } from "bullmq";

let producerTimeout = 2_000;
const producerTimeoutMs = () => producerTimeout;

/**
 * The API gives up on Redis quickly so that no request hangs. The worker has nobody waiting, and on a small
 * instance its first seconds can be slow enough to miss a two-second answer, so it waits longer.
 */
export function useWorkerTimeouts() {
  producerTimeout = 30_000;
}

/**
 * BullMQ connection options parsed from REDIS_URL. Passing options (not an
 * ioredis instance) lets BullMQ create and own its clients, and avoids type
 * clashes between ioredis versions. Workers require maxRetriesPerRequest=null.
 */
export function bullConnection(role: "worker" | "producer" = "worker", url = process.env.REDIS_URL): ConnectionOptions {
  if (!url) throw new Error("REDIS_URL is required for queues");
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: u.pathname.length > 1 ? Number(u.pathname.slice(1)) : undefined,
    tls: u.protocol === "rediss:" ? {} : undefined,
    connectTimeout: role === "worker" ? 10_000 : producerTimeoutMs(),
    maxRetriesPerRequest: role === "worker" ? null : 1,
    ...(role === "producer" && { commandTimeout: producerTimeoutMs() }),
  };
}
