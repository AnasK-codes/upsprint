// M10 Phase 2: time the platform queues for the baseline's deterministic account sample.
import fs from "node:fs";
import { importBackend, prepareBackendEnv } from "../lib/backend-env.mjs";

const out = process.argv[2] ?? "sync.json";
const full = process.argv.includes("--full");
const sample = Number(process.argv.find((arg) => arg.startsWith("--sample="))?.slice(9) ?? 300);
const mock = process.env.MOCK_URL ?? "http://localhost:4100";
prepareBackendEnv();

const expectedMock = new URL(mock).origin;
for (const key of ["LEETCODE_BASE_URL", "CODEFORCES_BASE_URL", "CODECHEF_BASE_URL"]) {
  if (!process.env[key] || new URL(process.env[key]!).origin !== expectedMock) {
    throw new Error(`${key} must point to the benchmark mock`);
  }
}
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(mock).hostname)) {
  throw new Error("The benchmark mock must be local");
}

const { default: prisma } = await importBackend("config/db.js");
const { getQueue, closeQueues } = await importBackend("queues/index.js");
const { getQueueConfig, syncQueueName } = await importBackend("queues/config.js");
const { PLATFORM_NAMES } = await importBackend("platforms/index.js");

type Account = { id: number; platform: string };

try {
  const getMockStats = async () => {
    const response = await fetch(`${mock}/__stats`);
    if (!response.ok) throw new Error(`Mock stats returned HTTP ${response.status}`);
    return response.json();
  };
  const total = await prisma.linkedAccount.count();
  // Prisma's dynamically imported client is untyped in this script.
  const accounts: Account[] = await prisma.$queryRaw`
    SELECT id, platform FROM "LinkedAccount" ORDER BY md5(id::text) LIMIT ${full ? total : sample}`;
  const workloads = PLATFORM_NAMES.map((platform: string) => ({
    platform,
    queue: getQueue(syncQueueName(platform)),
    accounts: accounts.filter((account) => account.platform === platform),
  }));
  const states = ["waiting", "prioritized", "active", "delayed", "waiting-children", "completed", "failed"];
  async function counts() {
    const all = await Promise.all(workloads.map(({ queue }: (typeof workloads)[number]) => queue.getJobCounts(...states)));
    return {
      pending: all.reduce((sum, row) => sum + row.waiting + row.prioritized + row.active + row.delayed + row["waiting-children"], 0),
      completed: all.reduce((sum, row) => sum + row.completed, 0),
      failed: all.reduce((sum, row) => sum + row.failed, 0),
    };
  }

  const before = await counts();
  if (before.pending) throw new Error("Wait for the benchmark connect jobs to finish before starting M10");
  const mockBefore = await getMockStats();
  const config = getQueueConfig();
  const started = Date.now();
  const window = Math.floor(started / config.syncIntervalMs);
  for (const { platform, queue, accounts } of workloads) {
    const isBatch = platform === "codeforces";
    const batchSize = isBatch ? config.codeforcesBatchSize : 1;
    const jobChunkSize = batchSize * 500;
    for (let offset = 0; offset < accounts.length; offset += jobChunkSize) {
      const chunk = accounts.slice(offset, offset + jobChunkSize);
      const jobs = [];
      for (let i = 0; i < chunk.length; i += batchSize) {
        const ids = chunk.slice(i, i + batchSize).map((account) => account.id);
        jobs.push({
          name: isBatch ? "sync-batch" : "sync",
          data: isBatch ? { accountIds: ids, window } : { accountId: ids[0], window },
          opts: { jobId: `bench-m10-${started}-${ids[0]}` },
        });
      }
      await queue.addBulk(jobs);
    }
  }

  // Redis is isolated for the benchmark. Queue states include fallback jobs and retries.
  const deadline = started + Number(process.env.SYNC_TIMEOUT_MS ?? (full ? 3_600_000 : 300_000));
  let after = await counts();
  while (after.pending > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    after = await counts();
  }
  const durationMs = Date.now() - started;
  let synced = 0;
  for (let offset = 0; offset < accounts.length; offset += 10_000) {
    synced += await prisma.linkedAccount.count({
      where: {
        id: { in: accounts.slice(offset, offset + 10_000).map((account) => account.id) },
        lastSyncedAt: { gte: new Date(started) },
      },
    });
  }
  const mockAfter = await getMockStats();
  const result = {
    metric: "M10", mode: full ? "queued-full" : `queued-sample-${sample}`,
    linkedAccountsTotal: total, accountsProcessed: accounts.length, accountsSynced: synced, durationMs,
    jobsCompleted: after.completed - before.completed, jobsFailed: after.failed - before.failed,
    jobsPending: after.pending, mockRequests: mockAfter.total - mockBefore.total,
    mockInjectedErrors: mockAfter.errors - mockBefore.errors,
    note: after.pending ? "deadline reached while jobs remained pending" :
      "elapsed enqueue-to-terminal time for background jobs, with platform limits and retries",
  };
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  console.log(result);
} finally {
  await closeQueues();
  await prisma.$disconnect();
}
