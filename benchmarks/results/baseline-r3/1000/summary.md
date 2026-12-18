# Benchmark summary: baseline-r3 / 1000 users

Generated 2026-11-12T16:10:54.330Z by scripts/summarize.ts from the raw files in this directory.

## Machine and run

```
label: baseline-r3
users: 1000
date_utc: 2026-11-12T15:39:33Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.15 (Debian 16.15-1.pgdg13+2) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198628352
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; charged; 0:00 remaining present: true 
git_sha: c75dc5878cc7f08b606ac742398d299deb4908b8
git_branch: baseline-v1-bench
baseline_v1_sha: 74c64460cfe05f8c02f0dff65f94cc53bdca1dd4
git_dirty_files: 0
seed_anchor: 2026-11-12
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.15 (Debian 16.15-1.pgdg13+2) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
```

Seed:

```
[seed] estimate: ~1,600 accounts, ~11,52,000 snapshot rows, ~1.3 GB incl. TOAST (calibrated on a 1k-user run; actual sizes printed at the end)
[seed] 59.8s VACUUM ANALYZE done
[seed] checksum: {"users":"1000","accounts":"1585","snapshots":"1141200","activity":"137407","leaderboard":"919","snapshot_md5":"6ca5fe2be5bc9f9e738525b27a8bd9dd","activity_md5":"7948662385b11cb0aaa44731cb1377f4","leaderboard_md5":"7c3b6fd4ce0306493c1c184c5badaa9a"}
[seed] 66.3s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 1.0 | 1.7 | 2.0 | 45.3 | 50.03 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 7.5 | 8.9 | 10.0 | 45.1 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 0.9 | 1.4 | 1.9 | 34.6 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 2.3 | 8.1 | 9.1 | 25.7 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 1.0 | 1.7 | 2.8 | 42.7 | 50.03 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 0.8 | 1.3 | 1.7 | 26.2 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 7.3 | 9.0 | 9.7 | 12.2 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 1.2 | 2.0 | 2.4 | 74.0 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 1.2 | 1.9 | 2.2 | 72.7 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 1.0 | 1.6 | 1.8 | 83.8 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 0.8 | 1.4 | 1.6 | 81.0 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 31.7 | 38.3 | 40.8 | 80.2 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 31.7 | 38.2 | 40.6 | 86.4 | 20.02 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 1.0 | 1.7 | 2.1 | 42.9 | 50.03 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 0.8 | 1.3 | 1.6 | 13.8 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 2.3 | 8.5 | 9.6 | 21.9 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 7.6 | 9.4 | 10.6 | 42.6 | 50.03 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 7.6 | 9.2 | 10.6 | 24.8 | 50.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 325.9 | 389.1 | 416.9 | 440.3 | 2.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 3449.2 | 4045.6 | 4961.6 | 5245.4 | 0.21 | 0.00 | 0 |
| M9 | m9-connect | warm | - | - | 1/1s | 427.8 | 433.2 | 433.9 | 434.2 | 1.02 | 0.00 | 0 |
| M14 | m14-concurrent-connect | warm | - | - | burst | 929.8 | 932.2 | 932.4 | 932.5 | n/a | 90.00 | 0 |

Notes: `cache=hit` repeats identical URLs, so the API's 60 s in-memory cache serves most requests (it measures the cache path); `cache=miss` pads the `page` parameter so every request has a unique cache key and runs the real query. Cold runs start right after an API restart with no warm-up; the Postgres buffer cache is not dropped. Rows with dropped iterations or non-zero error rates were not sustainable at the target rate.

M9 (connect, mock at 300 ms): 91 succeeded, 0 failed.

M14 (10 simultaneous connects): ok=1, failed=9; statuses {"201":1,"500":9}; API log lines matching unique-violation/rebuild-failed/deadlock: 27.

## M7: database cost

EXPLAIN (ANALYZE, BUFFERS) execution time, second (warm) run; full plans in `explain/`.

| SQL file | Execution ms | Planning ms |
|---|---|---|
| 01_fetch_latest_snapshots.sql | 51.90 | 0.15 |
| 02_platform_codeforces_page1.sql | 60.71 | 0.23 |
| 03_platform_codeforces_deep.sql | 57.56 | 0.21 |
| 04_platform_codeforces_filtered.sql | 48.57 | 0.22 |
| 05_leetcode_leaderboard_page1.sql | 47.86 | 0.22 |
| 06_prisma_global_leaderboard.sql | 0.04 | 0.06 |
| 07_prisma_filtered_leaderboard.sql | 0.11 | 0.06 |
| 08_prisma_daily_activity.sql | 0.08 | 0.05 |
| 09_prisma_user_rank.sql | 0.01 | 0.02 |
| 10_prisma_group_snapshots_G50.sql | 49.75 | 0.14 |
| 10_prisma_group_snapshots_G500.sql | 529.21 | 0.18 |

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

```
1. mean=3393.88ms max=4980.11ms calls=32 total=108604ms rows=17902080
   SELECT "public"."PlatformSnapshot"."id", "public"."PlatformSnapshot"."linkedAccountId", "public"."PlatformSnapshot"."rating", "public"."PlatformSnapshot"."problemsSolved", "public"."PlatformSnapshot"."rawData", "public".
2. mean=310.04ms max=411.83ms calls=182 total=56426ms rows=9959040
   SELECT "public"."PlatformSnapshot"."id", "public"."PlatformSnapshot"."linkedAccountId", "public"."PlatformSnapshot"."rating", "public"."PlatformSnapshot"."problemsSolved", "public"."PlatformSnapshot"."rawData", "public".
3. mean=34.71ms max=74.82ms calls=2412 total=83710ms rows=66330
   SELECT u.id as "userId", u.name, u."avatarUrl", ps.rating, ps."problemsSolved", ps."rankTitle", la.username as "handle" FROM "PlatformSnapshot" ps JOIN "LinkedAccount" la ON la.id = ps."linkedAccountId" JOIN "User" u ON 
4. mean=3.41ms max=4.35ms calls=32 total=109ms rows=42080
   SELECT "public"."DailyActivity"."id", "public"."DailyActivity"."linkedAccountId", "public"."DailyActivity"."date", "public"."DailyActivity"."count", "public"."DailyActivity"."createdAt", "public"."DailyActivity"."updated
5. mean=0.89ms max=1.26ms calls=32 total=29ms rows=24864
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."userId", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."createdAt", "public"."LinkedAccount"."currentSt
6. mean=0.72ms max=1.05ms calls=32 total=23ms rows=16000
   SELECT "public"."User"."id", "public"."User"."email", "public"."User"."password", "public"."User"."name", "public"."User"."batch", "public"."User"."branch", "public"."User"."createdAt", "public"."User"."avatarUrl", "publ
7. mean=0.46ms max=0.68ms calls=3005 total=1373ms rows=150250
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."userId", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."createdAt", "public"."LinkedAccount"."currentSt
8. mean=0.41ms max=0.54ms calls=32 total=13ms rows=14656
   SELECT "public"."Leaderboard"."id", "public"."Leaderboard"."userId", "public"."Leaderboard"."score", "public"."Leaderboard"."rank", "public"."Leaderboard"."updatedAt" FROM "public"."Leaderboard" WHERE "public"."Leaderboa
9. mean=0.38ms max=0.61ms calls=182 total=69ms rows=24752
   SELECT "public"."DailyActivity"."id", "public"."DailyActivity"."linkedAccountId", "public"."DailyActivity"."date", "public"."DailyActivity"."count", "public"."DailyActivity"."createdAt", "public"."DailyActivity"."updated
10. mean=0.36ms max=1.79ms calls=4480 total=1609ms rows=131849
   SELECT "public"."Leaderboard"."id", "public"."Leaderboard"."userId", "public"."Leaderboard"."score", "public"."Leaderboard"."rank", "public"."Leaderboard"."updatedAt" FROM "public"."Leaderboard" LEFT JOIN "public"."User"
```

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

run 1: 324 ms, run 2: 81 ms, run 3: 71 ms; median 81 ms; 919 users ranked from 1585 latest snapshots.

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

sample-300: 300 of 1686 accounts in 92663 ms (309 ms/account), mock requests 300, injected errors 8. measured on a sample; not extrapolated.

## M11: data freshness

[MEASURE] derived later from the cron schedule (6 h snapshot + daily 01:00 rebuild) and M10; not computed here.

## M12: storage

| Table | Rows (est.) | Total MB | Heap MB | Index MB | TOAST MB |
|---|---|---|---|---|---|
| PlatformSnapshot | 1140241 | 1143.6 | 1032.3 | 86.6 | 24.4 |
| DailyActivity | 137407 | 16.1 | 9.0 | 7.1 | 0.0 |
| User | 1000 | 0.3 | 0.1 | 0.2 | 0.0 |
| LinkedAccount | 1585 | 0.3 | 0.1 | 0.1 | 0.0 |
| GroupMember | 1640 | 0.3 | 0.1 | 0.1 | 0.0 |
| Leaderboard | 919 | 0.2 | 0.1 | 0.1 | 0.0 |
| Group | 68 | 0.1 | 0.0 | 0.0 | 0.0 |
| _prisma_migrations | -1 | 0.0 | 0.0 | 0.0 | 0.0 |
| JobRun | 0 | 0.0 | 0.0 | 0.0 | 0.0 |

PlatformSnapshot: 1141200 rows over 179.8 days for 1585 accounts = 121.9 rows/account/month, 1051 bytes/row (heap+index+TOAST).

## M13: API process memory (RSS)

Peak RSS during read-only load phase: 3189 MB; whole run (includes rebuild, connect, sync): 3189 MB (1752 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

824 of 827 listed users (99.64%) have a /leaderboard/user/:id rank different from their position in the paged list; max absolute difference 92; 0 not found. Examples: [{"userId":100,"listPosition":9,"userEndpointRank":11},{"userId":298,"listPosition":10,"userEndpointRank":12},{"userId":430,"listPosition":13,"userEndpointRank":15}]

## M18: frontend (Lighthouse, mobile)

| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KB) |
|---|---|---|---|---|---|---|
| home | 56 | 94 | 5857 | 0.561 | 0 | 255 |
| leaderboard | 52 | 92 | 6306 | 1.378 | 0 | 260 |
| profile | 78 | 92 | 6155 | 0.000 | 11 | 257 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the prerendered HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KB | Gzip KB |
|---|---|---|---|
| / | 15 | 884.5 | 273.6 |
| /leaderboard | 14 | 745.6 | 233.1 |
| /profile | 14 | 742.3 | 231.6 |

