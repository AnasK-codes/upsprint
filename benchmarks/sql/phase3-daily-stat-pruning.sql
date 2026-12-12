\pset format unaligned
\pset tuples_only on

SET enable_partition_pruning = on;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT date, rating, "problemsSolved"
FROM "DailyStat"
WHERE "linkedAccountId" = 1
  AND date >= DATE '2026-10-15' AND date < DATE '2026-11-14'
ORDER BY date;

SET enable_partition_pruning = off;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT date, rating, "problemsSolved"
FROM "DailyStat"
WHERE "linkedAccountId" = 1
  AND date >= DATE '2026-10-15' AND date < DATE '2026-11-14'
ORDER BY date;
