# UpSprint benchmark results

The baseline was recorded on `baseline-v1-bench` at `c75dc58`, derived from `baseline-v1` at `74c6446`. Baseline figures use the median of the three recorded run-level results. Phase 2 uses one full-duration run per available size. The reduced-history 100,000-user tier uses 30 days and one snapshot per day. [Methodology](../benchmarks/METHODOLOGY.md)

## Runs and environment

| Users | Baseline reports | Phase 2 report | Phase 2 power |
|---:|---|---|---|
| 1,000 | [r1](../benchmarks/results/baseline-r1/1000/summary.md) [r2](../benchmarks/results/baseline-r2/1000/summary.md) [r3](../benchmarks/results/baseline-r3/1000/summary.md) | [MEASURE] | — |
| 10,000 | [r1](../benchmarks/results/baseline-r1/10000/summary.md) [r2](../benchmarks/results/baseline-r2/10000/summary.md) [r3](../benchmarks/results/baseline-r3/10000/summary.md) | [MEASURE] | — |
| 100,000 | [MEASURE] | [MEASURE] | — |

The historical runs used an Apple M4 with 16 GB RAM, a 2-CPU/2-GiB Postgres 16 container and AC power. Each Phase 2 summary records the actual machine information. Compare results in the context of any power and environment differences.

## k6 response latency

The table reports HTTP p95 in milliseconds. Phase 2 also shows unexpected-status rates and dropped iterations. An overloaded run's percentiles include failed responses and timeouts. All p50/p95/p99 values, request rates, and cache variants are in the run summaries.

Historical warm misses sometimes reused warm-up cache keys. Phase 2 uses an explicit benchmark-only bypass. The historical warm-miss figures therefore lack a controlled before/after comparison. The platform SQL plans remain available independently.

### 1,000 users

| Scenario | Before p95 (ms) | Phase 2 p95 and outcome |
|---|---:|---|
| M1 global leaderboard, warm cache | 1.44 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.warm.hit.json) | [MEASURE] |
| M2 filtered leaderboard, warm cache | 1.40 [r1](../benchmarks/results/baseline-r1/1000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m2-filtered.warm.hit.json) | [MEASURE] |
| M3 Codeforces page 1, warm cache | 1.58 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.warm.hit.codeforces-p1.json) | [MEASURE] |
| M4 daily activity, warm cache | 1.28 [r1](../benchmarks/results/baseline-r1/1000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m4-daily-activity.warm.hit.json) | [MEASURE] |
| M5 user rank, warm | 9.16 [r1](../benchmarks/results/baseline-r1/1000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m5-user-rank.warm.json) | [MEASURE] |
| M6 50-member group, warm | 389.10 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g50.json) | [MEASURE] |
| M6 500-member group, warm | 4,121.11 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g500.json) | [MEASURE] |
| M9 connect at 1 req/s | 431.80 [r1](../benchmarks/results/baseline-r1/1000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m9-connect.warm.json) | [MEASURE] |
| M14 burst of 10 connects | 932.20 [r1](../benchmarks/results/baseline-r1/1000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m14-concurrent-connect.warm.json) | [MEASURE] |

### 10,000 users

| Scenario | Before p95 (ms) | Phase 2 p95 and outcome |
|---|---:|---|
| M1 global leaderboard, warm cache | 1.23 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.warm.hit.json) | [MEASURE] |
| M2 filtered leaderboard, warm cache | 1.32 [r1](../benchmarks/results/baseline-r1/10000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m2-filtered.warm.hit.json) | [MEASURE] |
| M3 Codeforces page 1, warm cache | 7,124.61 [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.warm.hit.codeforces-p1.json) | [MEASURE] |
| M4 daily activity, warm cache | 1.31 [r1](../benchmarks/results/baseline-r1/10000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m4-daily-activity.warm.hit.json) | [MEASURE] |
| M5 user rank, warm | 6.41 [r1](../benchmarks/results/baseline-r1/10000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m5-user-rank.warm.json) | [MEASURE] |
| M6 50-member group, warm | 434.06 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g50.json) | [MEASURE] |
| M6 500-member group, warm | 5,159.03 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g500.json) | [MEASURE] |
| M9 connect at 1 req/s | 1,319.92 [r1](../benchmarks/results/baseline-r1/10000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m9-connect.warm.json) | [MEASURE] |
| M14 burst of 10 connects | 5,699.74 [r1](../benchmarks/results/baseline-r1/10000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m14-concurrent-connect.warm.json) | [MEASURE] |

### 100,000 users

| Scenario | Before p95 (ms) | Phase 2 p95 and outcome |
|---|---:|---|
| M1 global leaderboard, warm cache | [MEASURE] | [MEASURE] |
| M2 filtered leaderboard, warm cache | [MEASURE] | [MEASURE] |
| M3 Codeforces page 1, warm cache | [MEASURE] | [MEASURE] |
| M4 daily activity, warm cache | [MEASURE] | [MEASURE] |
| M5 user rank, warm | [MEASURE] | [MEASURE] |
| M6 50-member group, warm | [MEASURE] | [MEASURE] |
| M6 500-member group, warm | [MEASURE] | [MEASURE] |
| M9 connect at 1 req/s | [MEASURE] | [MEASURE] |
| M14 burst of 10 connects | [MEASURE] | [MEASURE] |

## Account linking outcomes

Before, HTTP 201 included the snapshot and synchronous leaderboard rebuild. Phase 2 HTTP 202 measures handle validation and job acceptance. Worker completion below measures from account creation to a successful snapshot and leaderboard update. The two timings have different start points and should be read alongside each other.

| Users | M9 HTTP acceptance | M9 background completion | M14 HTTP success before → after | M14 background completion |
|---:|---|---|---|---|
| 1,000 | [MEASURE] | [MEASURE] | 1/10 [r1](../benchmarks/results/baseline-r1/1000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m14-concurrent-connect.warm.json) → [MEASURE] | [MEASURE] |
| 10,000 | [MEASURE] | [MEASURE] | 1/10 [r1](../benchmarks/results/baseline-r1/10000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m14-concurrent-connect.warm.json) → [MEASURE] | [MEASURE] |
| 100,000 | [MEASURE] | [MEASURE] | [MEASURE] → [MEASURE] | [MEASURE] |

## Ingestion and remaining measurements

M10 times the same deterministic sample size with a 300 ms mock and 2% injected errors. The baseline ran the serial sync loop. Phase 2 uses worker queues, per-platform rate limits, Codeforces batch requests, and retries. The elapsed time is a wall-clock sample measurement.

| Users | M10 before (ms) | M10 Phase 2 |
|---:|---:|---|
| 1,000 | 92,663.00 [r1](../benchmarks/results/baseline-r1/1000/sync.json) [r2](../benchmarks/results/baseline-r2/1000/sync.json) [r3](../benchmarks/results/baseline-r3/1000/sync.json) | [MEASURE] |
| 10,000 | 92,347.00 [r1](../benchmarks/results/baseline-r1/10000/sync.json) [r2](../benchmarks/results/baseline-r2/10000/sync.json) [r3](../benchmarks/results/baseline-r3/10000/sync.json) | [MEASURE] |
| 100,000 | [MEASURE] | [MEASURE] |

The per-run summaries link the supporting database plans, rebuild timings, table sizes, RSS, rank checks, and Lighthouse metrics. The live freshness gauge is `upsprint_data_freshness_seconds`. A freshness time series under benchmark load is [MEASURE].

<!-- phase4:begin -->
## Phase 4 leaderboard benchmarks

HTTP p95 is in milliseconds. Every number is the median of three completed runs. † marks errors or dropped iterations. Compare cache-miss SQL and Redis rows to isolate ranking work. Historical warm misses are excluded from baseline comparisons because they could reuse warm-up pages.

### 1,000 users

Recorded Phase 4 builds `c2f36bba1bd3ec8304c2c4c4e0a503582e39969e`.

| Scenario | Before | After SQL | After Redis | Outcome |
|---|---:|---:|---:|---|
| M1 global (cold.hit) | 1.66 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.cold.hit.json) | 6.16 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m1-global.cold.hit.json) | 6.23 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m1-global.cold.hit.json) | Redis slower than baseline, Redis slower than SQL |
| M1 global (cold.miss) | 8.90 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.cold.miss.json) | 8.12 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m1-global.cold.miss.json) | 6.25 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m1-global.cold.miss.json) | See linked runs |
| M1 global (warm.hit) | 1.44 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.warm.hit.json) | 6.28 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m1-global.warm.hit.json) | 6.19 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m1-global.warm.hit.json) | Redis slower than baseline |
| M1 global (warm.miss) | [MEASURE] | 8.01 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m1-global.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m1-global.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m1-global.warm.miss.json) | 6.17 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m1-global.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m1-global.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m1-global.warm.miss.json) | See linked runs |
| M2 filtered (cold.hit) | 1.70 [r1](../benchmarks/results/baseline-r1/1000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m2-filtered.cold.hit.json) | 7.35 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m2-filtered.cold.hit.json) | 6.53 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m2-filtered.cold.hit.json) | Redis slower than baseline |
| M2 filtered (warm.hit) | 1.40 [r1](../benchmarks/results/baseline-r1/1000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m2-filtered.warm.hit.json) | 6.91 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m2-filtered.warm.hit.json) | 6.44 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m2-filtered.warm.hit.json) | Redis slower than baseline |
| M2 filtered (warm.miss) | [MEASURE] | 7.18 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m2-filtered.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m2-filtered.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m2-filtered.warm.miss.json) | 6.24 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m2-filtered.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m2-filtered.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m2-filtered.warm.miss.json) | See linked runs |
| M3 platform (cold.hit.codeforces-p1) | 1.90 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.cold.hit.codeforces-p1.json) | 9.73 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.cold.hit.codeforces-p1.json) | 11.17 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.cold.hit.codeforces-p1.json) | Redis slower than baseline, Redis slower than SQL |
| M3 platform (cold.hit.codeforces-pdeep) | 1.78 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | 8.82 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | 10.08 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | Redis slower than baseline, Redis slower than SQL |
| M3 platform (warm.hit.codeforces-p1) | 1.58 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.warm.hit.codeforces-p1.json) | 9.24 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.warm.hit.codeforces-p1.json) | 10.58 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.warm.hit.codeforces-p1.json) | Redis slower than baseline, Redis slower than SQL |
| M3 platform (warm.hit.codeforces-pdeep) | 1.41 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | 8.05 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | 8.91 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | Redis slower than baseline, Redis slower than SQL |
| M3 platform (warm.miss.codeforces-p1) | [MEASURE] | 13.91 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.warm.miss.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.warm.miss.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.warm.miss.codeforces-p1.json) | 11.17 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.warm.miss.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.warm.miss.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.warm.miss.codeforces-p1.json) | See linked runs |
| M3 platform (warm.miss.codeforces-pdeep) | [MEASURE] | 13.17 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) | 9.33 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m3-platform.warm.miss.codeforces-pdeep.json) | See linked runs |
| M4 daily activity (cold.hit) | 1.71 [r1](../benchmarks/results/baseline-r1/1000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m4-daily-activity.cold.hit.json) | 6.12 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m4-daily-activity.cold.hit.json) | 6.09 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m4-daily-activity.cold.hit.json) | Redis slower than baseline |
| M4 daily activity (warm.hit) | 1.28 [r1](../benchmarks/results/baseline-r1/1000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m4-daily-activity.warm.hit.json) | 6.50 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m4-daily-activity.warm.hit.json) | 6.44 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m4-daily-activity.warm.hit.json) | Redis slower than baseline |
| M4 daily activity (warm.miss) | [MEASURE] | 6.69 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m4-daily-activity.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m4-daily-activity.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m4-daily-activity.warm.miss.json) | 6.30 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m4-daily-activity.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m4-daily-activity.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m4-daily-activity.warm.miss.json) | See linked runs |
| M5 user rank (cold) | 9.15 [r1](../benchmarks/results/baseline-r1/1000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m5-user-rank.cold.json) | 7.75 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m5-user-rank.cold.json) | 6.25 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m5-user-rank.cold.json) | See linked runs |
| M5 user rank (warm) | 9.16 [r1](../benchmarks/results/baseline-r1/1000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m5-user-rank.warm.json) | 7.57 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m5-user-rank.warm.json) | 6.16 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m5-user-rank.warm.json) | See linked runs |
| M6 group (warm.g50) | 389.10 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g50.json) | 12.30 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m6-group.warm.g50.json) | 12.98 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m6-group.warm.g50.json) | Redis slower than SQL |
| M6 group (warm.g500) | 4,121.11 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g500.json) | 33.23 [r1](../benchmarks/results/phase4-sql-r1/1000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/phase4-sql-r2/1000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/phase4-sql-r3/1000/k6/m6-group.warm.g500.json) | 16.33 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m6-group.warm.g500.json) | See linked runs |
| M9 connect (warm) | 431.80 [r1](../benchmarks/results/baseline-r1/1000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m9-connect.warm.json) | [MEASURE] | 323.21 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m9-connect.warm.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m9-connect.warm.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m9-connect.warm.json) | Not like-for-like with baseline: no sync runs before ownership is verified |
| M14 concurrent connect (warm) | 932.20 † [r1](../benchmarks/results/baseline-r1/1000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m14-concurrent-connect.warm.json) | [MEASURE] | 372.05 [r1](../benchmarks/results/phase4-redis-r1/1000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/phase4-redis-r2/1000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/phase4-redis-r3/1000/k6/m14-concurrent-connect.warm.json) | Not like-for-like with baseline: no sync runs before ownership is verified |

### 10,000 users

Recorded Phase 4 builds `c2f36bba1bd3ec8304c2c4c4e0a503582e39969e`.

| Scenario | Before | After SQL | After Redis | Outcome |
|---|---:|---:|---:|---|
| M1 global (cold.hit) | 1.36 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.cold.hit.json) | 6.12 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m1-global.cold.hit.json) | 6.12 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m1-global.cold.hit.json) | Redis slower than baseline, Redis slower than SQL |
| M1 global (cold.miss) | 6.48 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.cold.miss.json) | 32.40 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m1-global.cold.miss.json) | 6.19 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m1-global.cold.miss.json) | See linked runs |
| M1 global (warm.hit) | 1.23 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.warm.hit.json) | 6.29 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m1-global.warm.hit.json) | 6.13 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m1-global.warm.hit.json) | Redis slower than baseline |
| M1 global (warm.miss) | [MEASURE] | 31.86 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m1-global.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m1-global.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m1-global.warm.miss.json) | 6.37 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m1-global.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m1-global.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m1-global.warm.miss.json) | See linked runs |
| M2 filtered (cold.hit) | 1.46 [r1](../benchmarks/results/baseline-r1/10000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m2-filtered.cold.hit.json) | 6.76 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m2-filtered.cold.hit.json) | 6.45 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m2-filtered.cold.hit.json) | Redis slower than baseline |
| M2 filtered (warm.hit) | 1.32 [r1](../benchmarks/results/baseline-r1/10000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m2-filtered.warm.hit.json) | 6.45 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m2-filtered.warm.hit.json) | 6.49 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m2-filtered.warm.hit.json) | Redis slower than baseline, Redis slower than SQL |
| M2 filtered (warm.miss) | [MEASURE] | 8.55 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m2-filtered.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m2-filtered.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m2-filtered.warm.miss.json) | 6.19 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m2-filtered.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m2-filtered.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m2-filtered.warm.miss.json) | See linked runs |
| M3 platform (cold.hit.codeforces-p1) | 3,601.76 [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.cold.hit.codeforces-p1.json) | 10.53 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.cold.hit.codeforces-p1.json) | 10.41 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.cold.hit.codeforces-p1.json) | See linked runs |
| M3 platform (cold.hit.codeforces-pdeep) | 2.23 [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | 8.75 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | 9.95 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | Redis slower than baseline, Redis slower than SQL |
| M3 platform (warm.hit.codeforces-p1) | 7,124.61 † [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.warm.hit.codeforces-p1.json) | 9.25 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.warm.hit.codeforces-p1.json) | 10.15 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.warm.hit.codeforces-p1.json) | Redis slower than SQL, one or more runs had errors or drops |
| M3 platform (warm.hit.codeforces-pdeep) | 8,669.76 † [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | 8.47 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | 9.31 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | Redis slower than SQL, one or more runs had errors or drops |
| M3 platform (warm.miss.codeforces-p1) | [MEASURE] | 15.63 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.warm.miss.codeforces-p1.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.warm.miss.codeforces-p1.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.warm.miss.codeforces-p1.json) | 11.39 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.warm.miss.codeforces-p1.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.warm.miss.codeforces-p1.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.warm.miss.codeforces-p1.json) | See linked runs |
| M3 platform (warm.miss.codeforces-pdeep) | [MEASURE] | 15.19 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) | 10.03 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m3-platform.warm.miss.codeforces-pdeep.json) | See linked runs |
| M4 daily activity (cold.hit) | 1.43 [r1](../benchmarks/results/baseline-r1/10000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m4-daily-activity.cold.hit.json) | 6.24 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m4-daily-activity.cold.hit.json) | 6.16 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m4-daily-activity.cold.hit.json) | Redis slower than baseline |
| M4 daily activity (warm.hit) | 1.31 [r1](../benchmarks/results/baseline-r1/10000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m4-daily-activity.warm.hit.json) | 6.39 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m4-daily-activity.warm.hit.json) | 6.52 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m4-daily-activity.warm.hit.json) | Redis slower than baseline, Redis slower than SQL |
| M4 daily activity (warm.miss) | [MEASURE] | 9.90 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m4-daily-activity.warm.miss.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m4-daily-activity.warm.miss.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m4-daily-activity.warm.miss.json) | 6.39 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m4-daily-activity.warm.miss.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m4-daily-activity.warm.miss.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m4-daily-activity.warm.miss.json) | See linked runs |
| M5 user rank (cold) | 6.03 [r1](../benchmarks/results/baseline-r1/10000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m5-user-rank.cold.json) | 31.57 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m5-user-rank.cold.json) | 6.42 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m5-user-rank.cold.json) | Redis slower than baseline |
| M5 user rank (warm) | 6.41 [r1](../benchmarks/results/baseline-r1/10000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m5-user-rank.warm.json) | 31.14 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m5-user-rank.warm.json) | 6.26 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m5-user-rank.warm.json) | See linked runs |
| M6 group (warm.g50) | 434.06 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g50.json) | 12.44 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m6-group.warm.g50.json) | 13.18 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m6-group.warm.g50.json) | Redis slower than SQL |
| M6 group (warm.g500) | 5,159.03 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g500.json) | 43.24 [r1](../benchmarks/results/phase4-sql-r1/10000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/phase4-sql-r2/10000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/phase4-sql-r3/10000/k6/m6-group.warm.g500.json) | 17.39 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m6-group.warm.g500.json) | See linked runs |
| M9 connect (warm) | 1,319.92 † [r1](../benchmarks/results/baseline-r1/10000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m9-connect.warm.json) | [MEASURE] | 323.64 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m9-connect.warm.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m9-connect.warm.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m9-connect.warm.json) | Not like-for-like with baseline: no sync runs before ownership is verified |
| M14 concurrent connect (warm) | 5,699.74 † [r1](../benchmarks/results/baseline-r1/10000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m14-concurrent-connect.warm.json) | [MEASURE] | 373.49 [r1](../benchmarks/results/phase4-redis-r1/10000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/phase4-redis-r2/10000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/phase4-redis-r3/10000/k6/m14-concurrent-connect.warm.json) | Not like-for-like with baseline: no sync runs before ownership is verified |

### 100,000 users

| Scenario | Before | After SQL | After Redis | Outcome |
|---|---:|---:|---:|---|
| M1 global (warm.hit) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (warm.hit) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.hit.codeforces-p1) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (warm.hit) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M5 user rank (warm) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g50) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g500) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M9 connect (warm) | [MEASURE] | [MEASURE] | [MEASURE] | Not like-for-like with baseline: no sync runs before ownership is verified |
| M14 concurrent connect (warm) | [MEASURE] | [MEASURE] | [MEASURE] | Not like-for-like with baseline: no sync runs before ownership is verified |

Warm-cache M1 p95 by dataset size. The first line is baseline and the second is Phase 4 Redis.

```mermaid
xychart-beta
  title "Global leaderboard p95"
  x-axis ["1,000", "10,000"]
  y-axis "Milliseconds" 0 --> 7
  line [1.44, 1.23]
  line [6.19, 6.13]
```

### Projection timing and freshness

| Users | M8 full Redis reconciliation (ms) | M8 per-user update (ms) | M11 DB commit to HTTP visibility (ms) |
|---:|---:|---:|---:|
| 1,000 | 157.96 [r1](../benchmarks/results/phase4-redis-r1/1000/rebuild.json) [r2](../benchmarks/results/phase4-redis-r2/1000/rebuild.json) [r3](../benchmarks/results/phase4-redis-r3/1000/rebuild.json) | 7.04 [r1](../benchmarks/results/phase4-redis-r1/1000/phase4-projection.json) [r2](../benchmarks/results/phase4-redis-r2/1000/phase4-projection.json) [r3](../benchmarks/results/phase4-redis-r3/1000/phase4-projection.json) | 39.55 [r1](../benchmarks/results/phase4-redis-r1/1000/phase4-projection.json) [r2](../benchmarks/results/phase4-redis-r2/1000/phase4-projection.json) [r3](../benchmarks/results/phase4-redis-r3/1000/phase4-projection.json) |
| 10,000 | 1,583.33 [r1](../benchmarks/results/phase4-redis-r1/10000/rebuild.json) [r2](../benchmarks/results/phase4-redis-r2/10000/rebuild.json) [r3](../benchmarks/results/phase4-redis-r3/10000/rebuild.json) | 7.20 [r1](../benchmarks/results/phase4-redis-r1/10000/phase4-projection.json) [r2](../benchmarks/results/phase4-redis-r2/10000/phase4-projection.json) [r3](../benchmarks/results/phase4-redis-r3/10000/phase4-projection.json) | 39.01 [r1](../benchmarks/results/phase4-redis-r1/10000/phase4-projection.json) [r2](../benchmarks/results/phase4-redis-r2/10000/phase4-projection.json) [r3](../benchmarks/results/phase4-redis-r3/10000/phase4-projection.json) |
| 100,000 | [MEASURE] | [MEASURE] | [MEASURE] |

M11 also includes the configured platform polling interval, upstream sync, and any queue backlog. The table measures the downstream step.

### Changes to check against the measurements

- M1 global: ZSET score ordering and shared page cache.
- M2 filtered: Precomputed batch and branch boards.
- M3 platform: Precomputed platform ordering and batched profiles.
- M4 daily activity: Precomputed streak and active-day ordering.
- M5 user rank: ZREVRANK and ZCOUNT replace a SQL ranking window.
- M6 group: Group ZSETs or a single activity aggregate, with cached pages.
- M9 connect: Connect returns 202 and starts no sync until ownership is verified.
- M14 concurrent connect: Connect returns 202 and starts no sync until ownership is verified.

The shared privacy check queries PostgreSQL for displayed user IDs. Cold Redis calls, cache misses, and SQL fallback add work. Inspect the linked raw results before attributing regressions. [Leaderboard design](adr/0002-leaderboard-serving-and-caching.md)

<!-- phase4:end -->

### Why cached leaderboard reads are slower than the baseline

Measured on December 25, 2026 with 10,000 users (same seed checksum as the baseline runs), M1 warm cache at 50 req/s, Redis backend, median of three 30 s runs. Another project's dev servers and containers were also running on the laptop. Each variant switches off one per-request check in the built backend only. [Script](../benchmarks/scripts/cached-read-ablation.sh) · [summary](../benchmarks/results/cached-read-ablation/10000/summary.md) · [environment](../benchmarks/results/cached-read-ablation/10000/machine.txt)

| Variant | Median (ms) | p95 (ms) |
|---|---:|---:|
| Current code | 4.66 | 6.62 |
| Without the pending-ownership check | 4.34 | 6.40 |
| Without the visibility check | 4.74 | 6.46 |
| Without both database checks | 3.20 | 5.48 |
| `/leaderboard/ping` (middleware only, no store access) | 1.17 | 1.85 |

The baseline answered a cache hit from process memory. A cache hit now makes four sequential network calls: a PostgreSQL lookup for pending ownership changes, a Redis read of the cache revision, a Redis read of the page, and a PostgreSQL visibility check. PostgreSQL executes the two queries in 0.004 ms and 0.087 ms on average ([statements](../benchmarks/results/cached-read-ablation/10000/current/r2/pg-statements.txt)), while a single spaced round trip from the host takes a median 1.86 ms to Redis and 2.16 ms to PostgreSQL ([round trips](../benchmarks/results/cached-read-ablation/10000/roundtrip.json)). The cost is in reaching the stores, not in the queries.

Removing both checks saves 1.46 ms at the median and still leaves the two Redis reads. Removing only one saves little; the reason has not been established. Round-trip times here include Docker port forwarding through a Colima VM, so the size of the effect on a deployed host is [MEASURE].


### Phase 4 local verification without k6

One API instance served a synthetic leaderboard of 1,000 users backed by disposable
PostgreSQL and Redis containers. Four concurrent readers queried the first 20 rows over
loopback for 20 seconds per stage. The connection probe used a provisional p95 budget
of 100 ms. The largest tested level was 500 SSE streams.

| SSE streams | Successful GETs | GET p95 (ms) | Failed GETs | Dropped streams |
|---:|---:|---:|---:|---:|
| 0 | 31,268 | 3.86 | 0 | 0 |
| 100 | 34,923 | 3.66 | 0 | 0 |
| 250 | 37,995 | 2.75 | 0 | 0 |
| 500 | 35,816 | 3.00 | 0 | 0 |

Redis reconciliation took 86.02 ms on the same fixture. Across three controlled
updates, median incremental projection was 4.84 ms. The later outbox-to-HTTP probe
measured 34.36 ms median and 38.35 ms maximum from commit. The probe samples visibility
every 25 ms. Platform polling, upstream fetches and production traffic are outside this
measurement. [Raw measurements](../benchmarks/results/phase4-local/verification.json) [SSE and projection verification](../backend/tests/leaderboardRedis.test.ts)

## Phase 5 frontend Lighthouse (M18)

Measured on December 14, 2026. These local frontend runs used the same loopback [fixture](../benchmarks/fixtures/phase5.mjs), synthetic signed-in session, Chrome 158.0.8127.108, Lighthouse 13.6.0, Node 22.22.3, and mobile preset. The Apple M4 host had 16 GB of memory and was on AC power. Lighthouse metrics use the median of three successful runs per page, with the expected final URL verified. The baseline was rebuilt from the `baseline-v1` tag (`74c6446`). Step 5.5 (`af38357`) isolates the polish work from the broader redesign. The fixture provides 30 leaderboard entries, a signed-in profile, and a fixed activity feed. These measurements cover frontend loading on the fixture.

[Baseline runs](../benchmarks/results/phase5/baseline-v1/lighthouse-summary.json) · [Step 5.5 runs](../benchmarks/results/phase5/step-5.5/lighthouse-summary.json) · [Phase 5 after runs](../benchmarks/results/phase5/lighthouse/lighthouse-summary.json). Each directory contains the nine compressed Lighthouse reports and the first-load JavaScript report.

| Page | Metric | Baseline | Step 5.5 | Phase 5 after |
|---|---|---:|---:|---:|
| `/` | Performance | 56 | 92 | 100 |
| `/` | Accessibility | 94 | 100 | 100 |
| `/` | LCP (ms) | 5,857 | 3,312 | 905 |
| `/` | CLS | 0.5609 | 0.0295 | 0.0001 |
| `/` | TBT (ms) | 0 | 0 | 0.5 |
| `/` | JS transferred (KiB) | 255.3 | 341.8 | 251.9 |
| `/leaderboard` | Performance | 54 | 90 | 90 |
| `/leaderboard` | Accessibility | 92 | 100 | 100 |
| `/leaderboard` | LCP (ms) | 5,705 | 3,582 | 3,581 |
| `/leaderboard` | CLS | 1.3898 | 0.0000 | 0.0000 |
| `/leaderboard` | TBT (ms) | 0 | 0 | 0 |
| `/leaderboard` | JS transferred (KiB) | 260.3 | 239.7 | 235.1 |
| `/profile` | Performance | 77 | 92 | 92 |
| `/profile` | Accessibility | 92 | 100 | 100 |
| `/profile` | LCP (ms) | 6,980 | 3,419 | 3,343 |
| `/profile` | CLS | 0.0000 | 0.0000 | 0.0000 |
| `/profile` | TBT (ms) | 12 | 0 | 0 |
| `/profile` | JS transferred (KiB) | 256.7 | 260.9 | 213.8 |

### First-load JavaScript by route

Gzip KiB of script files referenced by production HTML. Lighthouse’s transfer rows above also include scripts fetched as the page runs. `/design` measures the production 404 shell. The showcase itself runs in development.

| Route | Baseline | Step 5.5 | Phase 5 after |
|---|---:|---:|---:|
| `/` | 273.6 | 289.0 | 243.0 |
| `/design` | — | 165.5 | 165.6 |
| `/leaderboard` | 233.1 | 271.0 | 266.3 |
| `/login` | 229.9 | 244.3 | 240.2 |
| `/oauth-success` | 226.0 | 241.5 | 237.4 |
| `/onboarding` | — | 248.9 | 244.8 |
| `/profile` | 231.6 | 292.9 | 246.2 |
| `/signup` | 229.3 | 244.3 | 240.2 |
| `/user/1` | 226.8 | 244.8 | 240.6 |

### Regressions

Homepage TBT increased from 0 to 0.5 ms against both earlier builds.

First-load HTML-referenced JavaScript remains above the original baseline on the leaderboard (+33.2 KiB), profile (+14.6 KiB), login (+10.3 KiB), signup (+10.9 KiB), OAuth callback (+11.4 KiB), and public profile (+13.8 KiB). The development-only design route’s production 404 shell grew by 0.1 KiB versus Step 5.5. Measured script transfer fell on all three M18 routes against both comparisons.

### Accessibility and viewport checks

The [browser audit](../benchmarks/results/phase5/frontend-qa.json) covers 18 page states at 375, 768, 1280, and 1440 px in light and dark, plus the command menu, mobile navigation, account-disconnect confirmation, and college interest form. The 144 page checks and the four dialog checks reported zero axe WCAG 2.1 A/AA violations. Keyboard checks verified the skip link, focus restoration, theme selection, leaderboard tabs, unobscured rank-row focus, and jump-to-rank. The audit checked 24 text and control contrast pairs and reduced-motion states. Screenshots were reviewed across the four widths and both themes. Cases where axe requested manual contrast review are listed in the raw audit.

### Redesigned frontend

Measured on December 25, 2026. All three builds were run that day on the same Apple M4 laptop, with Lighthouse 13.6.0, Node 22.22.3, Chrome 159.0.8154.113, the mobile preset and three runs per page (median). The redesigned build is `dd25ef6`, after the landing, profile, leaderboard and dashboard redesigns. The baseline is `baseline-v1` and Phase 5 is `5adc2bf`, each installed from its own lockfile. Another project's dev servers were also running. The fixture gained empty notification and badge responses, which only the new pages request. [Baseline](../benchmarks/results/phase5-redesign/baseline-v1/lighthouse-summary.json) · [Phase 5](../benchmarks/results/phase5-redesign/phase5/lighthouse-summary.json) · [Redesign](../benchmarks/results/phase5-redesign/current/lighthouse-summary.json)

| Page | Metric | Baseline | Phase 5 | Redesign |
|---|---|---:|---:|---:|
| `/` | Performance | 56 | 100 | 79 |
| `/` | Accessibility | 94 | 100 | 95 |
| `/` | LCP (ms) | 5,857 | 904 | 5,559 |
| `/` | CLS | 0.5609 | 0.0001 | 0.0000 |
| `/` | TBT (ms) | 0 | 0 | 17 |
| `/` | JS transferred (KiB) | 255.4 | 252.0 | 279.2 |
| `/leaderboard` | Performance | 54 | 91 | 83 |
| `/leaderboard` | Accessibility | 92 | 100 | 100 |
| `/leaderboard` | LCP (ms) | 5,556 | 3,440 | 4,748 |
| `/leaderboard` | CLS | 1.3898 | 0.0000 | 0.0010 |
| `/leaderboard` | TBT (ms) | 0 | 0 | 51 |
| `/leaderboard` | JS transferred (KiB) | 260.4 | 235.2 | 320.1 |
| `/profile` | Performance | 77 | 92 | 78 |
| `/profile` | Accessibility | 92 | 100 | 99 |
| `/profile` | LCP (ms) | 6,980 | 3,342 | 6,252 |
| `/profile` | CLS | 0.0000 | 0.0000 | 0.0010 |
| `/profile` | TBT (ms) | 10 | 0 | 26 |
| `/profile` | JS transferred (KiB) | 256.7 | 213.9 | 476.7 |

The redesign regressed performance and LCP on all three pages against Phase 5, and accessibility fell on `/` and `/profile`. The `/` report flags an element with an ARIA role that is missing its required children. The baseline and Phase 5 builds scored close to their December 14 results, so the change comes from the frontend code, not the machine or the Chrome version. Performance and LCP are still better than the baseline on all three pages, though only by one performance point on `/profile`.

#### Fixes to the redesigned pages

Measured on December 25, 2026 with the same fixture and settings, on the working tree based on `dd25ef6` before these changes were committed. [With fixes](../benchmarks/results/phase5-redesign/fixed/lighthouse-summary.json) · [No-fade experiment](../benchmarks/results/phase5-redesign/no-fade-experiment/lighthouse-summary.json)

Two fixes were kept:

- Pages that link to the dashboard prefetched the recharts library. The two charts that use it now load it on demand.
- Platform logos and the leaderboard trophy are now requested at the size they are shown.

A third change was measured and then reverted to keep the design. The main text on `/` and `/leaderboard` starts transparent and fades in, so it is not painted until the animation runs. The experiment moved it into place without fading.

| Page | Metric | Redesign | With fixes (current) | Fixes plus no fade (reverted) |
|---|---|---:|---:|---:|
| `/` | Performance | 79 | 80 | 100 |
| `/` | Accessibility | 95 | 95 | 95 |
| `/` | LCP (ms) | 5,559 | 5,490 | 1,206 |
| `/` | JS transferred (KiB) | 279.2 | 279.2 | 279.3 |
| `/leaderboard` | Performance | 83 | 82 | 86 |
| `/leaderboard` | Accessibility | 100 | 100 | 100 |
| `/leaderboard` | LCP (ms) | 4,748 | 4,810 | 4,244 |
| `/leaderboard` | JS transferred (KiB) | 320.1 | 320.2 | 320.3 |
| `/profile` | Performance | 78 | 82 | 83 |
| `/profile` | Accessibility | 99 | 99 | 99 |
| `/profile` | LCP (ms) | 6,252 | 4,893 | 4,835 |
| `/profile` | JS transferred (KiB) | 476.7 | 361.8 | 361.8 |

The fade-in is the main reason for the slow LCP on `/`. `/leaderboard` and `/profile` remain slower than Phase 5 even without it. The redesign ships more JavaScript, CSS and fonts than Phase 5 did; how much of the remaining gap each accounts for has not been measured. The accessibility findings on `/` and `/profile` were not changed.

### Reproduce the local frontend measurements

Start the fixture in its own terminal.

```bash
node benchmarks/fixtures/phase5.mjs
```

Run Lighthouse from the repository root. The suite uses the Lighthouse installation in `benchmarks/node_modules`.

```bash
API_URL=http://localhost:4357 FRONTEND_PORT=4356 LH_LOCAL_FIXTURE=1 \
  NEXT_PUBLIC_SITE_URL=http://localhost:4356 benchmarks/lighthouse.sh phase5
```

For the browser audit, install the QA tools in a temporary directory. Serve the production build with the fixture API URL baked in and run a development server for the design showcase. Set `DESIGN_URL` to the development origin. Set `QA_SCREENSHOTS=1` to capture the viewports.

```bash
qa_tools="$(mktemp -d)"
npm install --prefix "$qa_tools" axe-core@4.14.1 playwright-core@1.66.0
QA_TOOLS_DIR="$qa_tools" OUT_DIR="$(mktemp -d)" DESIGN_URL=http://localhost:4358 \
  node benchmarks/scripts/frontend-qa.mjs
```

## Phase 6 progress API (M16)

`GET /users/:id/progress?range=90d` returns the whole dashboard payload in one round trip. It runs a constant number of queries per request, independent of the number of linked accounts, contests or topics, and caches the result in Redis for 120 seconds per user, range and viewer kind. The cache is invalidated when the user syncs, links or unlinks an account, or changes profile or visibility settings.

| Scenario | p95 (ms) |
|---|---:|
| M16 progress API, public route, 90-day range, 1,000 users | [MEASURE] |
| M16 progress API, public route, 90-day range, 10,000 users | [MEASURE] |

Script: `benchmarks/k6/m16-progress.js`. It has not been run yet, and it is not part of `run-all.sh`. Before the numbers are recorded, check that the seeded users have `DailyActivity` and `DailyStat` rows. Otherwise the endpoint returns empty series and the latency understates real use. Record cold and warm cache results separately, as for M1 to M5.

`tests/progress.test.ts` includes a loose response-time guard (1.5 s for a three-platform user with two years of daily rows, 450 contests and 120 topic rows). It only catches accidental N+1 or full-table work. It is not a measurement and must not be quoted as one.

## Phase 7 event backbone (M19)

Step 7.1 asks for the time of a full replay at 100k users. **That has not been measured.**

| Measurement | Value |
|---|---|
| Full replay of `leaderboard-updater` at 100k users, from the outbox (`npm run events:replay -- --consumer leaderboard-updater --source outbox`) | `[MEASURE]` |
| Same replay from Kafka offsets (reset the group, start the consumer) | `[MEASURE]` |
| Relay publish throughput, events per second | `[MEASURE]` |
| Outbox publish latency p95 (write to published) | `[MEASURE]` |

How to measure: seed 100k users with `benchmarks/seed`, set `EVENT_BACKBONE=on`, emit one
`stats.changed` per user, run the replay command above, and save its raw output under
`benchmarks/results/m19/`. Replay re-projects each user from PostgreSQL, so its time is
dominated by the Redis projection, not by Kafka.

What was verified instead is correctness, in `backend/tests/events.test.ts` and
`backend/tests/eventsKafka.test.ts` (against a real Redpanda container): per-user ordering,
at-least-once publish, duplicate handling, lag reporting and replay by offset reset. Those
are tests, not benchmarks.

## Phase 8 horizontal scaling (M17)

Not run. The scaling test (k6 ramp against 1, 2 and 4 API replicas on kind) belongs to the Kubernetes
part of Phase 8, which has not been started. Observability from Step 8.2 (tracing, SLOs, alert rules) is
in `docs/SLO.md`.

| Scenario | Max sustainable req/s at the p95 SLO |
|---|---:|
| 1 API replica | `[MEASURE]` |
| 2 API replicas | `[MEASURE]` |
| 4 API replicas | `[MEASURE]` |
