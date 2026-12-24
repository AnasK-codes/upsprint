# Benchmark summary: phase4-redis-r2 / 1000 users

Generated 2026-12-23T14:09:50.329Z by scripts/summarize.ts from the raw files in this directory.

## Warnings

- WARN leaderboard projection timing failed
- SKIP lighthouse (SKIP_LIGHTHOUSE/QUICK)

## Machine and run

```
label: phase4-redis-r2
users: 1000
date_utc: 2026-12-23T13:38:05Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198632448
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; finishing charge; 0:09 remaining present: true 
git_sha: 9198d946b43c12a0c89b8bf07f19d72b69adb43c
git_branch: step-4.6-benchmarks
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
[seed] 15.4s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 4.9 | 6.1 | 6.9 | 24.7 | 50.03 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 5.3 | 6.1 | 6.7 | 16.8 | 50.03 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 4.9 | 6.3 | 7.2 | 18.1 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 5.3 | 7.6 | 8.2 | 10.7 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.9 | 6.5 | 7.8 | 17.9 | 50.03 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 4.9 | 7.7 | 9.2 | 16.2 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 5.0 | 7.0 | 8.0 | 10.7 | 50.00 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 9.6 | 11.3 | 13.0 | 18.7 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 8.6 | 10.4 | 11.6 | 22.3 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 8.5 | 10.0 | 11.4 | 14.8 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 7.5 | 9.2 | 10.9 | 23.5 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 9.7 | 11.1 | 12.4 | 17.9 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 8.7 | 12.5 | 14.3 | 24.7 | 20.02 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 5.0 | 6.1 | 7.1 | 18.7 | 50.03 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 4.9 | 6.3 | 7.1 | 12.0 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 5.1 | 6.3 | 7.0 | 9.8 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 5.6 | 6.2 | 7.0 | 18.1 | 50.03 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 5.5 | 6.1 | 6.9 | 9.0 | 50.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 10.7 | 12.3 | 18.2 | 22.8 | 2.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 12.8 | 18.8 | 20.1 | 20.4 | 0.21 | 0.00 | 0 |
| M9 | m9-connect | warm | - | - | 1/1s | 322.1 | 324.6 | 326.5 | 327.0 | 1.02 | 0.00 | 0 |
| M14 | m14-concurrent-connect | warm | - | - | burst | 354.9 | 365.0 | 365.1 | 365.1 | n/a | 0.00 | 0 |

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
| 01_fetch_latest_snapshots.sql | 0.86 | 0.12 |
| api-1-get-leaderboard-global-page-1.sql | 0.00 | 0.01 |
| api-2-get-leaderboard-global-page-1.sql | 0.08 | 0.04 |
| api-3-get-leaderboard-batch-2025-branch-cse.sql | 0.00 | 0.02 |
| api-4-get-leaderboard-batch-2025-branch-cse.sql | 0.07 | 0.04 |
| api-5-get-leaderboard-platform-codeforces-page-1.sql | 0.00 | 0.01 |
| api-6-get-leaderboard-platform-codeforces-page-1.sql | 0.08 | 0.03 |
| api-7-get-leaderboard-platform-codeforces-deep.sql | 0.00 | 0.01 |
| api-8-get-leaderboard-platform-codeforces-deep.sql | 0.01 | 0.02 |
| api-9-get-leaderboard-leetcode.sql | 0.00 | 0.01 |
| api-10-get-leaderboard-leetcode.sql | 0.07 | 0.03 |
| api-11-get-leaderboard-daily-activity.sql | 0.00 | 0.01 |
| api-12-get-leaderboard-daily-activity.sql | 0.07 | 0.03 |
| api-13-get-leaderboard-user-363.sql | 0.01 | 0.02 |
| api-14-get-leaderboard-user-363.sql | 0.00 | 0.01 |
| api-15-get-leaderboard-user-363.sql | 0.00 | 0.01 |
| api-16-get-leaderboard-user-363.sql | 0.01 | 0.02 |
| api-17-get-groups-1-leaderboard-50-members.sql | 0.01 | 0.01 |
| api-18-get-groups-1-leaderboard-50-members.sql | 0.00 | 0.01 |
| api-19-get-groups-1-leaderboard-50-members.sql | 0.01 | 0.04 |
| api-20-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-21-get-groups-2-leaderboard-500-members.sql | 0.00 | 0.01 |
| api-22-get-groups-2-leaderboard-500-members.sql | 0.04 | 0.04 |

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

```
1. mean=1.09ms max=2.63ms calls=12 total=13ms rows=12
   WITH eligible AS MATERIALIZED ( SELECT a.id, a."userId" FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId" WHERE a."verifiedAt" IS NOT NULL AND a."archivedAt" IS NULL AND u."leaderboardVisibility" = $1 ), accounts
2. mean=0.17ms max=0.41ms calls=27747 total=4658ms rows=27747
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
3. mean=0.15ms max=0.32ms calls=561 total=86ms rows=561
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
4. mean=0.15ms max=0.22ms calls=484 total=72ms rows=484
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
5. mean=0.15ms max=0.21ms calls=510 total=75ms rows=510
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) AND "public"
6. mean=0.15ms max=0.22ms calls=1584 total=230ms rows=1584
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) AND "public"."User"."lea
7. mean=0.14ms max=0.20ms calls=535 total=78ms rows=535
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) AND "pub
8. mean=0.14ms max=0.32ms calls=533 total=77ms rows=533
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
9. mean=0.14ms max=0.22ms calls=554 total=80ms rows=554
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
10. mean=0.14ms max=0.19ms calls=531 total=75ms rows=531
   SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."User"."id" FROM "public"."User" WHERE ("public"."User"."id" IN ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$
```

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

run 1: 288 ms, run 2: 164 ms, run 3: 157 ms; median 164 ms; 919 users ranked from 1585 latest snapshots.

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

queued-sample-300: 285 synced out of 300 selected accounts in 66668 ms, mock requests 399, injected errors 11. elapsed enqueue-to-terminal time for background jobs, with platform limits and retries.

## M11: data freshness

[MEASURE] The age of the latest data is exported as upsprint_data_freshness_seconds.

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

Peak RSS during read-only load phase: 210 MB; whole run (includes rebuild, connect, sync): 210 MB (1824 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

0 of 827 listed users (0%) have a /leaderboard/user/:id rank different from their position in the paged list; max absolute difference 0; 0 not found. Examples: []

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

