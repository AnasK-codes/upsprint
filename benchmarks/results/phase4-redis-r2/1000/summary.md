# Benchmark summary: phase4-redis-r2 / 1000 users

Generated 2026-12-24T14:30:41.000Z by scripts/summarize.ts from the raw files in this directory.

## Warnings

- SKIP lighthouse (SKIP_LIGHTHOUSE/QUICK)

## Machine and run

```
label: phase4-redis-r2
users: 1000
date_utc: 2026-12-24T13:58:56Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198624256
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; finishing charge; 0:10 remaining present: true 
git_sha: c2f36bba1bd3ec8304c2c4c4e0a503582e39969e
git_branch: step-4.6-projection-timing
baseline_v1_sha: 74c64460cfe05f8c02f0dff65f94cc53bdca1dd4
git_dirty_files: 0
redis: isolated benchmark Redis at port 6383
leaderboard_backend: redis
seed_anchor: 2026-11-12
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
```

Seed:

```
[seed] estimate: ~1,600 accounts, ~11,52,000 snapshot rows, ~1.3 GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)
[seed] 14.1s VACUUM ANALYZE done
[seed] checksum: {"users":"1000","accounts":"1585","snapshots":"1141200","activity":"143874","leaderboard":"919","snapshot_md5_v3":"00c17879a593524d3f544062876f14ae","activity_md5_v3":"c4c31c01443d6810be92b9272ffebfc0","leaderboard_md5":"b9d5878869e93e97906b8d3927d092e2"}
[seed] 15.3s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 5.0 | 6.2 | 7.1 | 19.0 | 50.00 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 5.3 | 6.2 | 7.2 | 16.9 | 50.03 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 5.0 | 6.3 | 7.1 | 12.9 | 50.02 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 5.2 | 6.3 | 7.4 | 16.6 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.9 | 6.6 | 8.4 | 17.9 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 4.7 | 6.4 | 7.9 | 10.7 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 5.0 | 6.2 | 6.9 | 9.9 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 8.3 | 10.5 | 12.7 | 22.8 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 7.3 | 9.4 | 11.4 | 21.2 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 8.4 | 9.9 | 11.5 | 21.6 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 7.3 | 8.7 | 9.9 | 20.9 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 9.5 | 11.2 | 12.5 | 22.2 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 7.7 | 9.3 | 10.3 | 17.8 | 20.02 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 4.9 | 6.1 | 6.9 | 19.0 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 5.0 | 6.4 | 7.4 | 14.2 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 5.1 | 6.1 | 6.9 | 13.0 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 5.7 | 6.4 | 7.3 | 17.8 | 50.03 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 5.5 | 6.2 | 6.9 | 16.7 | 50.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 11.0 | 13.0 | 14.7 | 15.7 | 2.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 12.2 | 16.3 | 16.8 | 16.9 | 0.20 | 0.00 | 0 |
| M9 | m9-connect | warm | - | - | 1/1s | 321.8 | 323.2 | 324.5 | 325.4 | 1.02 | 0.00 | 0 |
| M14 | m14-concurrent-connect | warm | - | - | burst | 349.9 | 359.6 | 359.7 | 359.7 | n/a | 0.00 | 0 |

Notes: `cache=hit` repeats identical URLs, so repeated requests exercise the configured page cache; `cache=miss` uses the benchmark-only cache bypass, leaving the page number and SQL workload unchanged. Cold runs start right after an API restart with no warm-up; the Postgres buffer cache is not dropped. Rows with dropped iterations or non-zero error rates were not sustainable at the target rate.

M9 (connect, mock at 300 ms): 91 accepted, 0 failed across warm-up and measurement.

M14 (10 simultaneous connects): 10 accepted, 0 failed. HTTP statuses {"202":10}. Matching constraint or deadlock log lines: 0.

### Background account sync after HTTP acceptance

- M9: 0 synced, 0 failed, 61 pending or rejected. p95 n/a ms from account creation to sync completion.
- M14: 0 synced, 0 failed, 10 pending or rejected. p95 n/a ms from account creation to sync completion.

## M7: database cost

EXPLAIN (ANALYZE, BUFFERS) execution time, second (warm) run; full plans in `explain/`.

| SQL file | Execution ms | Planning ms |
|---|---|---|
| 01_fetch_latest_snapshots.sql | 0.84 | 0.10 |
| api-1-get-leaderboard-global-page-1.sql | 0.01 | 0.02 |
| api-2-get-leaderboard-global-page-1.sql | 0.08 | 0.04 |
| api-3-get-leaderboard-batch-2025-branch-cse.sql | 0.00 | 0.02 |
| api-4-get-leaderboard-batch-2025-branch-cse.sql | 0.07 | 0.03 |
| api-5-get-leaderboard-platform-codeforces-page-1.sql | 0.00 | 0.01 |
| api-6-get-leaderboard-platform-codeforces-page-1.sql | 0.08 | 0.04 |
| api-7-get-leaderboard-platform-codeforces-deep.sql | 0.00 | 0.01 |
| api-8-get-leaderboard-platform-codeforces-deep.sql | 0.01 | 0.02 |
| api-9-get-leaderboard-leetcode.sql | 0.00 | 0.01 |
| api-10-get-leaderboard-leetcode.sql | 0.08 | 0.03 |
| api-11-get-leaderboard-daily-activity.sql | 0.00 | 0.01 |
| api-12-get-leaderboard-daily-activity.sql | 0.07 | 0.02 |
| api-13-get-leaderboard-user-363.sql | 0.01 | 0.01 |
| api-14-get-leaderboard-user-363.sql | 0.00 | 0.01 |
| api-15-get-leaderboard-user-363.sql | 0.00 | 0.01 |
| api-16-get-leaderboard-user-363.sql | 0.01 | 0.02 |
| api-17-get-groups-1-leaderboard-50-members.sql | 0.00 | 0.01 |
| api-18-get-groups-1-leaderboard-50-members.sql | 0.00 | 0.01 |
| api-19-get-groups-1-leaderboard-50-members.sql | 0.01 | 0.04 |
| api-20-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-21-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-22-get-groups-2-leaderboard-500-members.sql | 0.04 | 0.04 |

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

```
1. mean=1.25ms max=2.69ms calls=12 total=15ms rows=12
   WITH eligible AS MATERIALIZED ( SELECT a.id, a."userId" FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId" WHERE a."verifiedAt" IS NOT NULL AND a."archivedAt" IS NULL AND u."leaderboardVisibility" = $1 ), accounts
2. mean=0.17ms max=0.69ms calls=27749 total=4639ms rows=27749
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
3. mean=0.15ms max=0.23ms calls=504 total=74ms rows=504
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
4. mean=0.14ms max=0.20ms calls=545 total=78ms rows=545
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
5. mean=0.14ms max=0.22ms calls=592 total=83ms rows=592
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) AND "public"
6. mean=0.14ms max=0.23ms calls=551 total=77ms rows=551
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
7. mean=0.14ms max=0.19ms calls=525 total=73ms rows=525
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
8. mean=0.14ms max=0.27ms calls=483 total=66ms rows=483
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) AND "pub
9. mean=0.14ms max=0.19ms calls=1529 total=210ms rows=1529
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) AND "public"."User"."lea
10. mean=0.14ms max=0.19ms calls=535 total=73ms rows=535
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
```

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

run 1: 287 ms, run 2: 162 ms, run 3: 166 ms; median 166 ms; 919 users ranked from 1585 latest snapshots.

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

queued-sample-300: 285 synced out of 300 selected accounts in 66288 ms, mock requests 399, injected errors 11. elapsed enqueue-to-terminal time for background jobs, with platform limits and retries.

## M11: data freshness

Controlled update to API visibility: median 40.3 ms. M8 incremental projection: median 7.4 ms. Platform polling and upstream sync are measured separately. Raw runs are in phase4-projection.json.

## M12: storage

| Table | Rows (est.) | Total MB | Heap MB | Index MB | TOAST MB |
|---|---|---|---|---|---|
| PlatformSnapshot | 1141200 | 306.9 | 220.3 | 86.6 | 0.0 |
| DailyStat | 285300 | 22.6 | 16.2 | 6.2 | 0.0 |
| DailyActivity | 143874 | 16.8 | 9.4 | 7.4 | 0.0 |
| RawPlatformArchive | 1585 | 2.1 | 1.4 | 0.2 | 0.4 |
| LinkedAccount | 1585 | 1.0 | 0.4 | 0.6 | 0.0 |
| CodeforcesAcceptedSubmission | 5621 | 0.8 | 0.6 | 0.2 | 0.0 |
| User | 1000 | 0.7 | 0.2 | 0.4 | 0.0 |
| ContestResult | 1359 | 0.3 | 0.1 | 0.1 | 0.0 |
| Leaderboard | 919 | 0.3 | 0.1 | 0.2 | 0.0 |
| GroupMember | 1640 | 0.3 | 0.1 | 0.1 | 0.0 |
| TagStat | 2606 | 0.3 | 0.1 | 0.1 | 0.0 |
| PlatformStatsCurrent | 1585 | 0.2 | 0.1 | 0.1 | 0.0 |
| Group | 68 | 0.1 | 0.0 | 0.0 | 0.0 |
| JobRun | 1 | 0.1 | 0.0 | 0.0 | 0.0 |
| Notification | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| _prisma_migrations | 28 | 0.0 | 0.0 | 0.0 | 0.0 |
| OAuthCode | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Contest | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
| OutboxEvent | 0 | 0.0 | 0.0 | 0.0 | 0.0 |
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

PlatformSnapshot: 1141200 rows over 179.8 days for 1585 accounts = 121.9 rows/account/month, 282 bytes/row (heap+index+TOAST).

## M13: API process memory (RSS)

Peak RSS during read-only load phase: 213 MB; whole run (includes rebuild, connect, sync): 213 MB (1822 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

0 of 827 listed users (0%) have a /leaderboard/user/:id rank different from their position in the paged list; max absolute difference 0; 0 not found. Examples: []

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

