// M12: table / index / TOAST sizes and snapshot density. Usage: tsx scripts/table-sizes.ts <out.json>
import fs from "node:fs";
import pg from "pg";

const out = process.argv[2] ?? "table-sizes.json";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://bench:bench@localhost:5433/upsprint_bench" });
await c.connect();
const tables = (await c.query(`
  SELECT c.relname AS table,
         SUM(GREATEST(leaf.reltuples, 0))::bigint AS rows_est,
         SUM(pg_total_relation_size(leaf.oid))::bigint AS total_bytes,
         SUM(pg_relation_size(leaf.oid))::bigint AS heap_bytes,
         SUM(pg_indexes_size(leaf.oid))::bigint AS index_bytes,
         SUM(COALESCE(pg_total_relation_size(leaf.reltoastrelid), 0))::bigint AS toast_bytes
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  CROSS JOIN LATERAL (
    SELECT tree.relid FROM pg_partition_tree(c.oid) tree WHERE c.relkind = 'p' AND tree.isleaf
    UNION ALL SELECT c.oid WHERE c.relkind = 'r'
  ) leaves
  JOIN pg_class leaf ON leaf.oid = leaves.relid
  WHERE n.nspname='public' AND c.relkind IN ('r','p') AND NOT c.relispartition
  GROUP BY c.relname ORDER BY total_bytes DESC`)).rows
  .map((r) => ({ ...r, total_bytes: Number(r.total_bytes), heap_bytes: Number(r.heap_bytes), index_bytes: Number(r.index_bytes), toast_bytes: Number(r.toast_bytes), rows_est: Number(r.rows_est) }));
const s = (await c.query(`SELECT count(*)::bigint AS snaps, count(DISTINCT "linkedAccountId")::int AS accounts,
  min("createdAt") AS first, max("createdAt") AS last FROM "PlatformSnapshot"`)).rows[0];
const snaps = Number(s.snaps);
const spanDays = Math.max(1, (new Date(s.last).getTime() - new Date(s.first).getTime()) / 86400000);
const snapT = tables.find((t) => t.table === "PlatformSnapshot");
const res = {
  metric: "M12", tables,
  readModelBytes: tables.filter((row) => ["PlatformStatsCurrent", "DailyStat", "ContestResult", "TagStat",
    "RawPlatformArchive", "CodeforcesAcceptedSubmission"].includes(row.table)).reduce((total, row) => total + row.total_bytes, 0),
  platformSnapshot: {
    rows: snaps, accountsWithSnapshots: s.accounts, spanDays: Number(spanDays.toFixed(1)),
    rowsPerAccountPerMonth: s.accounts ? Number((snaps / s.accounts / (spanDays / 30.4375)).toFixed(1)) : null,
    totalBytes: snapT?.total_bytes,
    snapshotBytesPerAccountPerMonth: snapT && s.accounts ? Math.round(snapT.total_bytes / s.accounts / (spanDays / 30.4375)) : null,
    bytesPerRow: snapT ? Math.round(snapT.total_bytes / Math.max(1, snaps)) : null,
  },
};
const mb = (b: number) => (b / 1048576).toFixed(1);
console.log("[sizes]\n" + tables.map((t) => `  ${t.table.padEnd(18)} total=${mb(t.total_bytes)} MB heap=${mb(t.heap_bytes)} idx=${mb(t.index_bytes)} toast=${mb(t.toast_bytes)}`).join("\n"));
console.log("[sizes] PlatformSnapshot:", JSON.stringify(res.platformSnapshot));
fs.writeFileSync(out, JSON.stringify(res, null, 2));
await c.end();
