// Measure worker completion independently of k6 POST response latency.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const out = process.argv[2];
const logs = fs.readdirSync(path.join(out, "logs"));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const metrics = {};
  for (const metric of ["m9", "m14"]) {
    const file = logs.find((f) => f.startsWith(metric === "m9" ? "k6-warm-m9-" : "k6-m14-"));
    if (!file) continue;
    const lines = fs.readFileSync(path.join(out, "logs", file), "utf8").replace(/\\"/g, '"');
    const ids = Array.from(new Set([...lines.matchAll(new RegExp(`"${metric}":true,"userId":(\\d+)`, "g"))]
      .map((m) => Number(m[1]))));
    if (!ids.length) continue;

    const deadline = Date.now() + 90_000;
    let rows;
    do {
      ({ rows } = await client.query(`
        SELECT "syncStatus", EXTRACT(EPOCH FROM ("lastSyncedAt" - "createdAt")) * 1000 AS ms
        FROM "LinkedAccount"
        WHERE platform = 'codechef' AND "userId" = ANY($1)`, [ids]));
      if (rows.length === ids.length && rows.every((r) => r.syncStatus !== "PENDING_SYNC")) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    } while (Date.now() < deadline);

    const latency = rows.filter((r) => r.syncStatus === "OK").map((r) => Number(r.ms)).sort((a,b) => a-b);
    const quantile = (q: number) => latency.length ? latency[Math.ceil(q * latency.length) - 1] : null;
    metrics[metric] = {
      candidates: ids.length, synced: latency.length,
      failed: rows.filter((r) => r.syncStatus === "FAILED").length,
      pendingOrRejected: ids.length - rows.filter((r) => r.syncStatus !== "PENDING_SYNC").length,
      p50Ms: quantile(.50), p95Ms: quantile(.95), p99Ms: quantile(.99),
    };
  }
  fs.writeFileSync(path.join(out, "connect-sync.json"), JSON.stringify(metrics, null, 2));
} finally {
  await client.end();
}
