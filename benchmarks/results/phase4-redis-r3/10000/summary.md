# Benchmark summary: phase4-redis-r3 / 10000 users

Generated 2026-12-24T18:32:52.513Z by scripts/summarize.ts from the raw files in this directory.

## Warnings

- SKIP lighthouse (SKIP_LIGHTHOUSE/QUICK)

## Machine and run

```
label: phase4-redis-r3
users: 10000
date_utc: 2026-12-24T17:58:30Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198624256
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; charged; 0:00 remaining present: true 
git_sha: c2f36bba1bd3ec8304c2c4c4e0a503582e39969e
git_branch: step-4.6-projection-timing
baseline_v1_sha: 74c64460cfe05f8c02f0dff65f94cc53bdca1dd4
git_dirty_files: 0
redis: isolated benchmark Redis at port 6383
leaderboard_backend: redis
seed_anchor: 2026-11-13
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
```

Seed:

```
[seed] estimate: ~16,000 accounts, ~1,15,20,000 snapshot rows, ~12.9 GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)
[seed] 143.3s VACUUM ANALYZE done
[seed] checksum: {"users":"10000","accounts":"15958","snapshots":"11489760","activity":"1435258","leaderboard":"9253","snapshot_md5_v3":"17e2ebe7412a072189b854c85cbd9656","activity_md5_v3":"ae081138d21a46e51fba32e599e91853","leaderboard_md5":"9d2b549cc3c546c034b5e925508484c1"}
[seed] 156.9s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 5.0 | 6.1 | 6.8 | 19.6 | 50.00 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 5.2 | 6.3 | 7.5 | 17.5 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 4.8 | 6.1 | 7.0 | 9.8 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 5.3 | 6.4 | 7.2 | 16.8 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.9 | 6.5 | 8.1 | 18.6 | 50.03 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 4.8 | 6.5 | 8.7 | 11.1 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 5.3 | 6.2 | 7.0 | 8.7 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 8.4 | 10.6 | 12.6 | 18.6 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 8.5 | 12.9 | 13.7 | 22.5 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 8.3 | 10.2 | 11.4 | 22.7 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 7.8 | 9.3 | 10.8 | 19.6 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 10.0 | 12.4 | 14.8 | 24.3 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 8.5 | 10.0 | 10.6 | 22.7 | 20.02 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 4.9 | 6.2 | 6.8 | 29.8 | 50.03 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 4.8 | 6.1 | 6.9 | 15.3 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 5.2 | 6.4 | 7.3 | 13.7 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 5.6 | 6.2 | 7.1 | 18.6 | 50.03 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 5.5 | 6.3 | 6.8 | 9.7 | 50.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 11.2 | 13.2 | 15.9 | 16.3 | 2.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 11.9 | 17.6 | 21.9 | 23.2 | 0.20 | 0.00 | 0 |
| M9 | m9-connect | warm | - | - | 1/1s | 322.1 | 323.6 | 324.5 | 325.4 | 1.02 | 0.00 | 0 |
| M14 | m14-concurrent-connect | warm | - | - | burst | 362.4 | 373.5 | 373.6 | 373.6 | n/a | 0.00 | 0 |

Notes: `cache=hit` repeats identical URLs, so repeated requests exercise the configured page cache; `cache=miss` uses the benchmark-only cache bypass, leaving the page number and SQL workload unchanged. Cold runs start right after an API restart with no warm-up; the Postgres buffer cache is not dropped. Rows with dropped iterations or non-zero error rates were not sustainable at the target rate.

M9 (connect, mock at 300 ms): 92 accepted, 0 failed across warm-up and measurement.

M14 (10 simultaneous connects): 10 accepted, 0 failed. HTTP statuses {"202":10}. Matching constraint or deadlock log lines: 0.

### Background account sync after HTTP acceptance

- M9: 0 synced, 0 failed, 61 pending or rejected. p95 n/a ms from account creation to sync completion.
- M14: 0 synced, 0 failed, 10 pending or rejected. p95 n/a ms from account creation to sync completion.

## M7: database cost

EXPLAIN (ANALYZE, BUFFERS) execution time, second (warm) run; full plans in `explain/`.

| SQL file | Execution ms | Planning ms |
|---|---|---|
| 01_fetch_latest_snapshots.sql | 7.24 | 0.08 |
| api-1-get-leaderboard-global-page-1.sql | 0.00 | 0.02 |
| api-2-get-leaderboard-global-page-1.sql | 0.04 | 0.03 |
| api-3-get-leaderboard-batch-2024-branch-cse.sql | 0.00 | 0.01 |
| api-4-get-leaderboard-batch-2024-branch-cse.sql | 0.05 | 0.04 |
| api-5-get-leaderboard-platform-codeforces-page-1.sql | 0.01 | 0.02 |
| api-6-get-leaderboard-platform-codeforces-page-1.sql | 0.05 | 0.04 |
| api-7-get-leaderboard-platform-codeforces-deep.sql | 0.00 | 0.01 |
| api-8-get-leaderboard-platform-codeforces-deep.sql | 0.02 | 0.02 |
| api-9-get-leaderboard-leetcode.sql | 0.00 | 0.01 |
| api-10-get-leaderboard-leetcode.sql | 0.05 | 0.03 |
| api-11-get-leaderboard-daily-activity.sql | 0.00 | 0.01 |
| api-12-get-leaderboard-daily-activity.sql | 0.04 | 0.03 |
| api-13-get-leaderboard-user-5329.sql | 0.01 | 0.02 |
| api-14-get-leaderboard-user-5329.sql | 0.01 | 0.02 |
| api-15-get-leaderboard-user-5329.sql | 0.00 | 0.01 |
| api-16-get-leaderboard-user-5329.sql | 0.01 | 0.02 |
| api-17-get-groups-1-leaderboard-50-members.sql | 0.01 | 0.01 |
| api-18-get-groups-1-leaderboard-50-members.sql | 0.00 | 0.01 |
| api-19-get-groups-1-leaderboard-50-members.sql | 0.01 | 0.04 |
| api-20-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-21-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-22-get-groups-2-leaderboard-500-members.sql | 0.04 | 0.04 |

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

```
1. mean=10.52ms max=20.04ms calls=12 total=126ms rows=12
   WITH eligible AS MATERIALIZED ( SELECT a.id, a."userId" FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId" WHERE a."verifiedAt" IS NOT NULL AND a."archivedAt" IS NULL AND u."leaderboardVisibility" = $1 ), accounts
2. mean=0.17ms max=0.66ms calls=4205 total=708ms rows=4205
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) AND "public"."User"."leaderboard
3. mean=0.12ms max=1.04ms calls=37214 total=4488ms rows=37214
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
4. mean=0.11ms max=0.15ms calls=31 total=3ms rows=31
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."GroupMember"."id" FROM "public"."GroupMember" WHERE ("public"."GroupMember"."groupId" = $1 AND "public"."GroupMember"."userId" IN ($2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$
5. mean=0.04ms max=0.08ms calls=181 total=7ms rows=181
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."GroupMember"."id" FROM "public"."GroupMember" WHERE ("public"."GroupMember"."groupId" = $1 AND "public"."GroupMember"."userId" IN ($2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$
6. mean=0.03ms max=0.08ms calls=212 total=7ms rows=212
   SELECT "public"."GroupMember"."id" FROM "public"."GroupMember" WHERE (("public"."GroupMember"."userId" = $1 AND "public"."GroupMember"."groupId" = $2) AND $5=$6) LIMIT $3 OFFSET $4
7. mean=0.03ms max=0.05ms calls=20 total=1ms rows=20
   select count(*) from pg_stat_activity where datname=$1 and backend_type=$2 and state<>$3 and pid<>pg_backend_pid()
8. mean=0.01ms max=0.04ms calls=6001 total=66ms rows=10410
   SELECT "public"."LinkedAccount"."id", "public"."LinkedAccount"."platform", "public"."LinkedAccount"."username", "public"."LinkedAccount"."currentStreak", "public"."LinkedAccount"."userId" FROM "public"."LinkedAccount" WH
9. mean=0.01ms max=0.08ms calls=6001 total=64ms rows=6001
   SELECT "public"."User"."id", "public"."User"."name", "public"."User"."batch", "public"."User"."branch", "public"."User"."avatarUrl", "public"."User"."combinedStreak" FROM "public"."User" WHERE ("public"."User"."id" = $1 
10. mean=0.01ms max=0.09ms calls=6001 total=36ms rows=6001
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1) AND "public"."User"."leaderboardVisibility" = CAST($2::text AS "public"."LeaderboardVisibility")
```

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

run 1: 1794 ms, run 2: 1621 ms, run 3: 1601 ms; median 1621 ms; 9253 users ranked from 15958 latest snapshots.

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

queued-sample-300: 296 synced out of 300 selected accounts in 71990 ms, mock requests 416, injected errors 12. elapsed enqueue-to-terminal time for background jobs, with platform limits and retries.

## M11: data freshness

Controlled update to API visibility: median 39.0 ms. M8 incremental projection: median 7.8 ms. Platform polling and upstream sync are measured separately. Raw runs are in phase4-projection.json.

## M12: storage

| Table | Rows (est.) | Total MB | Heap MB | Index MB | TOAST MB |
|---|---|---|---|---|---|
| PlatformSnapshot | 11493609 | 2929.5 | 2213.5 | 715.4 | 0.0 |
| DailyStat | 2872440 | 223.8 | 162.0 | 61.6 | 0.0 |
| DailyActivity | 1435258 | 167.4 | 93.4 | 74.0 | 0.0 |
| RawPlatformArchive | 15958 | 18.1 | 14.2 | 0.8 | 3.1 |
| LinkedAccount | 15958 | 8.1 | 3.8 | 4.3 | 0.0 |
| CodeforcesAcceptedSubmission | 56779 | 7.5 | 5.7 | 1.7 | 0.0 |
| User | 10000 | 4.9 | 2.4 | 2.5 | 0.0 |
| ContestResult | 13608 | 2.2 | 1.3 | 0.9 | 0.0 |
| Leaderboard | 9253 | 2.1 | 1.0 | 1.1 | 0.0 |
| TagStat | 26022 | 2.1 | 1.2 | 0.9 | 0.0 |
| PlatformStatsCurrent | 15958 | 1.5 | 1.1 | 0.4 | 0.0 |
| GroupMember | 11680 | 1.4 | 0.7 | 0.7 | 0.0 |
| Group | 668 | 0.2 | 0.1 | 0.1 | 0.0 |
| JobRun | 1 | 0.1 | 0.0 | 0.0 | 0.0 |
| Notification | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| OutboxEvent | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| _prisma_migrations | 28 | 0.0 | 0.0 | 0.0 | 0.0 |
| Contest | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| OAuthCode | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| ContestReminder | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| WeeklyDigest | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Goal | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| CollegeInterest | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Badge | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| UserBadge | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| NotificationPreference | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| ProcessedEvent | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| AccountQueueTask | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| StreakFreeze | 0 | 0.0 | 0.0 | 0.0 | 0.0 |

PlatformSnapshot: 11489760 rows over 179.8 days for 15958 accounts = 121.9 rows/account/month, 267 bytes/row (heap+index+TOAST).

## M13: API process memory (RSS)

Peak RSS during read-only load phase: 209 MB; whole run (includes rebuild, connect, sync): 303 MB (1839 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

0 of 5000 listed users (0%) have a /leaderboard/user/:id rank different from their position in the paged list (deterministic sample); max absolute difference 0; 0 not found. Examples: []

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

