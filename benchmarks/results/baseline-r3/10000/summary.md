# Benchmark summary: baseline-r3 / 10000 users

Generated 2026-11-13T13:06:11.302Z by scripts/summarize.ts from the raw files in this directory.

## Warnings

- Working tree had 4 modified tracked file(s) when this ran.

## Machine and run

```
label: baseline-r3
users: 10000
date_utc: 2026-11-13T12:22:37Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.15 (Debian 16.15-1.pgdg13+2) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198624256
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; charged; 0:00 remaining present: true 
git_sha: c75dc5878cc7f08b606ac742398d299deb4908b8
git_branch: baseline-v1-bench
baseline_v1_sha: 74c64460cfe05f8c02f0dff65f94cc53bdca1dd4
git_dirty_files: 4
seed_anchor: 2026-11-13
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.15 (Debian 16.15-1.pgdg13+2) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
```

Seed:

```
[seed] estimate: ~16,000 accounts, ~1,15,20,000 snapshot rows, ~12.9 GB incl. TOAST (calibrated on a 1k-user run; actual sizes printed at the end)
[seed] 625.4s VACUUM ANALYZE done
[seed] checksum: {"users":"10000","accounts":"15958","snapshots":"11489760","activity":"1369638","leaderboard":"9253","snapshot_md5_v3":"0b23f84506e9f9876274fcc05573b9df","activity_md5_v3":"b9d370e9c6ad503914b54b3dfe7c2a60","leaderboard_md5":"be2baadee43c92da72f9612459f9d0e0"}
[seed] 695.2s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 1.0 | 1.3 | 1.8 | 46.9 | 50.00 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 4.1 | 5.6 | 6.5 | 47.7 | 50.03 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 0.9 | 1.1 | 1.4 | 24.4 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 1.9 | 5.3 | 6.2 | 17.4 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 1.0 | 1.3 | 3.6 | 47.6 | 50.03 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 0.8 | 1.1 | 1.7 | 17.8 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 5.2 | 6.6 | 7.5 | 17.2 | 50.00 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 0.8 | 3126.1 | 8589.1 | 9042.9 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 0.8 | 1.9 | 6655.3 | 7120.2 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 0.7 | 8699.5 | 18869.0 | 20371.5 | 19.62 | 0.00 | 23 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 1.1 | 8669.8 | 18030.0 | 19478.8 | 19.63 | 0.00 | 23 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 60001.1 | 60001.3 | 60001.3 | 60001.3 | 6.37 | 70.16 | 587 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 60001.5 | 60001.7 | 60002.0 | 60002.1 | 6.38 | 69.71 | 585 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 0.9 | 1.2 | 1.5 | 45.7 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 0.9 | 1.6 | 1.9 | 35.8 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 2.2 | 8.7 | 10.0 | 25.5 | 50.00 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 5.5 | 6.2 | 6.8 | 46.2 | 50.00 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 7.8 | 9.3 | 10.7 | 15.6 | 50.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 360.3 | 428.1 | 455.1 | 475.2 | 2.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 3952.9 | 5159.0 | 5839.5 | 6003.3 | 0.21 | 0.00 | 0 |
| M9 | m9-connect | warm | - | - | 1/1s | 1074.7 | 1319.9 | 1598.9 | 1767.5 | 1.00 | 1.67 | 0 |
| M14 | m14-concurrent-connect | warm | - | - | burst | 5500.0 | 5501.2 | 5501.3 | 5501.3 | n/a | 90.00 | 0 |

Notes: `cache=hit` repeats identical URLs, so the API's 60 s in-memory cache serves most requests (it measures the cache path); `cache=miss` pads the `page` parameter so every request has a unique cache key and runs the real query. Cold runs start right after an API restart with no warm-up; the Postgres buffer cache is not dropped. Rows with dropped iterations or non-zero error rates were not sustainable at the target rate.

M9 (connect, mock at 300 ms): 90 succeeded, 1 failed.

M14 (10 simultaneous connects): ok=1, failed=9; statuses {"201":1,"500":9}; API log lines matching unique-violation/rebuild-failed/deadlock: 30.

## M7: database cost

EXPLAIN (ANALYZE, BUFFERS) execution time, second (warm) run; full plans in `explain/`.

| SQL file | Execution ms | Planning ms |
|---|---|---|
| 01_fetch_latest_snapshots.sql | 530.53 | 0.24 |
| 02_platform_codeforces_page1.sql | 518.10 | 0.25 |
| 03_platform_codeforces_deep.sql | 521.34 | 0.26 |
| 04_platform_codeforces_filtered.sql | 536.59 | 0.28 |
| 05_leetcode_leaderboard_page1.sql | 536.00 | 0.28 |
| 06_prisma_global_leaderboard.sql | 0.07 | 0.06 |
| 07_prisma_filtered_leaderboard.sql | 0.51 | 0.07 |
| 08_prisma_daily_activity.sql | 0.10 | 0.05 |
| 09_prisma_user_rank.sql | 0.01 | 0.03 |
| 10_prisma_group_snapshots_G50.sql | 62.84 | 0.17 |
| 10_prisma_group_snapshots_G500.sql | 9023.33 | 0.17 |

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

```
1. mean=3932.41ms max=6146.99ms calls=32 total=125837ms rows=17786880
   SELECT "public"."PlatformSnapshot"."id", "public"."PlatformSnapshot"."linkedAccountId", "public"."PlatformSnapshot"."rating", "public"."PlatformSnapshot"."problemsSolved", "public"."PlatformSnapshot"."rawData", "public".
2. mean=2912.25ms max=4820.48ms calls=1117 total=3252980ms rows=38614
   SELECT u.id as "userId", u.name, u."avatarUrl", ps.rating, ps."problemsSolved", ps."rankTitle", la.username as "handle" FROM "PlatformSnapshot" ps JOIN "LinkedAccount" la ON la.id = ps."linkedAccountId" JOIN "User" u ON 
3. mean=347.40ms max=440.38ms calls=181 total=62879ms rows=11207520
   SELECT "public"."PlatformSnapshot"."id", "public"."PlatformSnapshot"."linkedAccountId", "public"."PlatformSnapshot"."rating", "public"."PlatformSnapshot"."problemsSolved", "public"."PlatformSnapshot"."rawData", "public".
4. mean=19.61ms max=83.08ms calls=32 total=627ms rows=41024
   SELECT "public"."DailyActivity"."id", "public"."DailyActivity"."linkedAccountId", "public"."DailyActivity"."date", "public"."DailyActivity"."count", "public"."DailyActivity"."createdAt", "public"."DailyActivity"."updated
5. mean=3.80ms max=6.94ms calls=32 total=122ms rows=24704
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."userId", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."createdAt", "public"."LinkedAccount"."currentSt
6. mean=2.92ms max=5.34ms calls=32 total=93ms rows=16000
   SELECT "public"."User"."id", "public"."User"."email", "public"."User"."password", "public"."User"."name", "public"."User"."batch", "public"."User"."branch", "public"."User"."createdAt", "public"."User"."avatarUrl", "publ
7. mean=1.89ms max=2.67ms calls=32 total=60ms rows=14624
   SELECT "public"."Leaderboard"."id", "public"."Leaderboard"."userId", "public"."Leaderboard"."score", "public"."Leaderboard"."rank", "public"."Leaderboard"."updatedAt" FROM "public"."Leaderboard" WHERE "public"."Leaderboa
8. mean=1.62ms max=2.57ms calls=181 total=293ms rows=15566
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."userId", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."createdAt", "public"."LinkedAccount"."currentSt
9. mean=1.57ms max=3.61ms calls=4476 total=7006ms rows=223800
   SELECT "public"."Leaderboard"."id", "public"."Leaderboard"."userId", "public"."Leaderboard"."score", "public"."Leaderboard"."rank", "public"."Leaderboard"."updatedAt" FROM "public"."Leaderboard" LEFT JOIN "public"."User"
10. mean=1.17ms max=2.25ms calls=6001 total=7036ms rows=10435
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."currentStreak", "public"."LinkedAccount"."userId" FROM "public"."LinkedAccount" WH
```

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

run 1: 1509 ms, run 2: 755 ms, run 3: 733 ms; median 755 ms; 9253 users ranked from 15958 latest snapshots.

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

sample-300: 300 of 16059 accounts in 92401 ms (308 ms/account), mock requests 300, injected errors 8. measured on a sample; not extrapolated.

## M11: data freshness

[MEASURE] derived later from the cron schedule (6 h snapshot + daily 01:00 rebuild) and M10; not computed here.

## M12: storage

| Table | Rows (est.) | Total MB | Heap MB | Index MB | TOAST MB |
|---|---|---|---|---|---|
| PlatformSnapshot | 11496133 | 11201.4 | 10273.4 | 715.4 | 209.7 |
| DailyActivity | 1369638 | 159.8 | 89.2 | 70.6 | 0.0 |
| User | 10000 | 2.3 | 1.0 | 1.3 | 0.0 |
| LinkedAccount | 15958 | 1.9 | 1.3 | 0.6 | 0.0 |
| GroupMember | 11680 | 1.4 | 0.7 | 0.7 | 0.0 |
| Leaderboard | 9253 | 1.3 | 0.5 | 0.7 | 0.0 |
| Group | 668 | 0.2 | 0.1 | 0.1 | 0.0 |
| _prisma_migrations | -1 | 0.0 | 0.0 | 0.0 | 0.0 |
| JobRun | 0 | 0.0 | 0.0 | 0.0 | 0.0 |

PlatformSnapshot: 11489760 rows over 179.8 days for 15958 accounts = 121.9 rows/account/month, 1022 bytes/row (heap+index+TOAST).

## M13: API process memory (RSS)

Peak RSS during read-only load phase: 3179 MB; whole run (includes rebuild, connect, sync): 3179 MB (1857 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

4994 of 5000 listed users (99.88%) have a /leaderboard/user/:id rank different from their position in the paged list (deterministic sample); max absolute difference 938; 0 not found. Examples: [{"userId":4449,"listPosition":19,"userEndpointRank":21},{"userId":7831,"listPosition":17,"userEndpointRank":19},{"userId":4679,"listPosition":22,"userEndpointRank":25}]

## M18: frontend (Lighthouse, mobile)

| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KB) |
|---|---|---|---|---|---|---|
| home | 56 | 94 | 5857 | 0.561 | 0 | 255 |
| leaderboard | 54 | 92 | 5556 | 1.381 | 0 | 260 |
| profile | 78 | 92 | 6155 | 0.000 | 10 | 257 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the prerendered HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KB | Gzip KB |
|---|---|---|---|
| / | 15 | 884.5 | 273.6 |
| /leaderboard | 14 | 745.6 | 233.1 |
| /profile | 14 | 742.3 | 231.6 |

