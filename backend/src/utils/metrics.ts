import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";

export const registry = new Registry();
collectDefaultMetrics({ register: registry });
const registers = [registry];

export const requestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
  registers,
});

export const jobDuration = new Histogram({
  name: "upsprint_job_duration_seconds",
  help: "Duration of each job attempt in seconds",
  labelNames: ["queue", "platform"] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
  registers,
});

export const jobOutcomes = new Counter({
  name: "upsprint_jobs_total",
  help: "Jobs that reached a terminal outcome",
  labelNames: ["queue", "platform", "outcome"] as const,
  registers,
});

export const queueDepth = new Gauge({
  name: "upsprint_queue_depth",
  help: "Current number of jobs by queue and state",
  labelNames: ["queue", "state"] as const,
  registers,
});

export const dataFreshness = new Gauge({
  name: "upsprint_data_freshness_seconds",
  help: "Seconds since the most recently successful account sync",
  registers,
});

const externalDuration = new Histogram({
  name: "upsprint_external_api_duration_seconds",
  help: "External platform HTTP latency in seconds",
  labelNames: ["platform", "outcome"] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 15],
  registers,
});

export async function observePlatformRequest<T>(platform: string, fetch: () => Promise<T>): Promise<T> {
  const finish = externalDuration.startTimer({ platform });
  try {
    const result = await fetch();
    finish({ outcome: "success" });
    return result;
  } catch (error) {
    finish({ outcome: "error" });
    throw error;
  }
}

export const prismaQueryDuration = new Histogram({
  name: "upsprint_prisma_query_duration_seconds",
  help: "Duration reported by Prisma for database queries in seconds",
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
  registers,
});

export const leaderboardRebuild = {
  runs: new Counter({ name: "upsprint_leaderboard_rebuilds_total", help: "Full leaderboard rebuild attempts", registers }),
  snapshots: new Counter({ name: "upsprint_leaderboard_rebuild_snapshots_total", help: "Snapshots read by full rebuilds", registers }),
  lastDuration: new Gauge({ name: "upsprint_leaderboard_rebuild_last_duration_seconds", help: "Duration of last successful full rebuild", registers }),
  users: new Gauge({ name: "upsprint_leaderboard_users_ranked", help: "Rows ranked in the last full rebuild", registers }),
  lastFailure: new Gauge({ name: "upsprint_leaderboard_rebuild_last_failure_timestamp_seconds", help: "Unix timestamp of last failed full rebuild", registers }),
};
