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

| Scenario | Before | After SQL | After Redis | Outcome |
|---|---:|---:|---:|---|
| M1 global (cold.hit) | 1.66 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (cold.miss) | 8.90 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.cold.miss.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (warm.hit) | 1.44 [r1](../benchmarks/results/baseline-r1/1000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m1-global.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (cold.hit) | 1.70 [r1](../benchmarks/results/baseline-r1/1000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m2-filtered.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (warm.hit) | 1.40 [r1](../benchmarks/results/baseline-r1/1000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m2-filtered.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (cold.hit.codeforces-p1) | 1.90 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.cold.hit.codeforces-p1.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (cold.hit.codeforces-pdeep) | 1.78 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.hit.codeforces-p1) | 1.58 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.warm.hit.codeforces-p1.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.hit.codeforces-pdeep) | 1.41 [r1](../benchmarks/results/baseline-r1/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.miss.codeforces-p1) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.miss.codeforces-pdeep) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (cold.hit) | 1.71 [r1](../benchmarks/results/baseline-r1/1000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m4-daily-activity.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (warm.hit) | 1.28 [r1](../benchmarks/results/baseline-r1/1000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m4-daily-activity.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M5 user rank (cold) | 9.15 [r1](../benchmarks/results/baseline-r1/1000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m5-user-rank.cold.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M5 user rank (warm) | 9.16 [r1](../benchmarks/results/baseline-r1/1000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m5-user-rank.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g50) | 389.10 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g50.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g500) | 4,121.11 [r1](../benchmarks/results/baseline-r1/1000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m6-group.warm.g500.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M9 connect (warm) | 431.80 [r1](../benchmarks/results/baseline-r1/1000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m9-connect.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M14 concurrent connect (warm) | 932.20 † [r1](../benchmarks/results/baseline-r1/1000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/1000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/1000/k6/m14-concurrent-connect.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |

### 10,000 users

| Scenario | Before | After SQL | After Redis | Outcome |
|---|---:|---:|---:|---|
| M1 global (cold.hit) | 1.36 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (cold.miss) | 6.48 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.cold.miss.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.cold.miss.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.cold.miss.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (warm.hit) | 1.23 [r1](../benchmarks/results/baseline-r1/10000/k6/m1-global.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m1-global.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m1-global.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M1 global (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (cold.hit) | 1.46 [r1](../benchmarks/results/baseline-r1/10000/k6/m2-filtered.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m2-filtered.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m2-filtered.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (warm.hit) | 1.32 [r1](../benchmarks/results/baseline-r1/10000/k6/m2-filtered.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m2-filtered.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m2-filtered.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M2 filtered (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (cold.hit.codeforces-p1) | 3,601.76 [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.cold.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.cold.hit.codeforces-p1.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (cold.hit.codeforces-pdeep) | 2.23 [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.cold.hit.codeforces-pdeep.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.hit.codeforces-p1) | 7,124.61 † [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.warm.hit.codeforces-p1.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.warm.hit.codeforces-p1.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.hit.codeforces-pdeep) | 8,669.76 † [r1](../benchmarks/results/baseline-r1/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m3-platform.warm.hit.codeforces-pdeep.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.miss.codeforces-p1) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M3 platform (warm.miss.codeforces-pdeep) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (cold.hit) | 1.43 [r1](../benchmarks/results/baseline-r1/10000/k6/m4-daily-activity.cold.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m4-daily-activity.cold.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m4-daily-activity.cold.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (warm.hit) | 1.31 [r1](../benchmarks/results/baseline-r1/10000/k6/m4-daily-activity.warm.hit.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m4-daily-activity.warm.hit.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m4-daily-activity.warm.hit.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M4 daily activity (warm.miss) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M5 user rank (cold) | 6.03 [r1](../benchmarks/results/baseline-r1/10000/k6/m5-user-rank.cold.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m5-user-rank.cold.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m5-user-rank.cold.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M5 user rank (warm) | 6.41 [r1](../benchmarks/results/baseline-r1/10000/k6/m5-user-rank.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m5-user-rank.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m5-user-rank.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g50) | 434.06 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g50.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g50.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g50.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M6 group (warm.g500) | 5,159.03 [r1](../benchmarks/results/baseline-r1/10000/k6/m6-group.warm.g500.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m6-group.warm.g500.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m6-group.warm.g500.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M9 connect (warm) | 1,319.92 † [r1](../benchmarks/results/baseline-r1/10000/k6/m9-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m9-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m9-connect.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |
| M14 concurrent connect (warm) | 5,699.74 † [r1](../benchmarks/results/baseline-r1/10000/k6/m14-concurrent-connect.warm.json) [r2](../benchmarks/results/baseline-r2/10000/k6/m14-concurrent-connect.warm.json) [r3](../benchmarks/results/baseline-r3/10000/k6/m14-concurrent-connect.warm.json) | [MEASURE] | [MEASURE] | [MEASURE] |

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
| M9 connect (warm) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |
| M14 concurrent connect (warm) | [MEASURE] | [MEASURE] | [MEASURE] | [MEASURE] |

The p95 chart is [MEASURE]. It needs baseline and Redis medians at two or more dataset sizes.

### Projection timing and freshness

| Users | M8 full Redis reconciliation (ms) | M8 per-user update (ms) | M11 DB commit to HTTP visibility (ms) |
|---:|---:|---:|---:|
| 1,000 | [MEASURE] | [MEASURE] | [MEASURE] |
| 10,000 | [MEASURE] | [MEASURE] | [MEASURE] |
| 100,000 | [MEASURE] | [MEASURE] | [MEASURE] |

M11 also includes the configured platform polling interval, upstream sync, and any queue backlog. The table measures the downstream step.

### Changes to check against the measurements

- M1 global uses ZSET score ordering and shared page cache.
- M2 filtered uses Precomputed batch and branch boards.
- M3 platform uses Precomputed platform ordering and batched profiles.
- M4 daily activity uses Precomputed streak and active-day ordering.
- M5 user rank uses ZREVRANK and ZCOUNT replace a SQL ranking window.
- M6 group uses Group ZSETs or a single activity aggregate, with cached pages.
- M9 connect uses The account API queues platform sync as in Phase 2.
- M14 concurrent connect uses The account API queues platform sync as in Phase 2.

The shared privacy check queries PostgreSQL for displayed user IDs. Cold Redis calls, cache misses, and SQL fallback add work. Inspect the linked raw results before attributing regressions. [Leaderboard design](adr/0002-leaderboard-serving-and-caching.md)

<!-- phase4:end -->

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
