# Benchmark summary: phase4-sql-r1 / 10000 users

Generated 2026-12-23T16:40:03.638Z by scripts/summarize.ts from the raw files in this directory.

## Machine and run

```
label: phase4-sql-r1
users: 10000
date_utc: 2026-12-23T16:12:03Z
cpu_model: Apple M4
cpu_cores_logical: 10
cpu_cores_physical: 10
ram_gb: 16
os: macOS 27.0.1 (Darwin 27.0.0)
node: v22.22.3
k6: k6 v2.3.0 (commit/devel, go1.27.1, darwin/arm64)
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
docker_vm: cpus=4 mem_bytes=6198632448
power: Now drawing from 'AC Power'  -InternalBattery-0 (id=23265379)	100%; charged; 0:00 remaining present: true 
git_sha: 9198d946b43c12a0c89b8bf07f19d72b69adb43c
git_branch: step-4.6-benchmarks
baseline_v1_sha: 74c64460cfe05f8c02f0dff65f94cc53bdca1dd4
git_dirty_files: 0
redis: isolated benchmark Redis at port 6383
leaderboard_backend: sql
seed_anchor: 2026-11-13
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
```

Seed:

```
[seed] estimate: ~16,000 accounts, ~1,15,20,000 snapshot rows, ~12.9 GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)
[seed] 140.9s VACUUM ANALYZE done
[seed] checksum: {"users":"10000","accounts":"15958","snapshots":"11489760","activity":"1435258","leaderboard":"9253","snapshot_md5_v3":"17e2ebe7412a072189b854c85cbd9656","activity_md5_v3":"ae081138d21a46e51fba32e599e91853","leaderboard_md5":"9d2b549cc3c546c034b5e925508484c1"}
[seed] 154.3s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 4.9 | 6.5 | 8.3 | 96.7 | 50.03 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 30.4 | 32.4 | 33.8 | 59.3 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 5.0 | 6.2 | 7.1 | 89.0 | 50.02 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 30.4 | 31.9 | 33.2 | 38.7 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.7 | 7.0 | 17.6 | 35.9 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 4.9 | 6.5 | 18.5 | 26.9 | 50.02 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 7.3 | 8.6 | 9.1 | 11.5 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 7.3 | 9.3 | 10.7 | 45.9 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 6.8 | 8.7 | 11.0 | 42.4 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 7.7 | 9.1 | 10.0 | 43.3 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 7.0 | 8.8 | 10.8 | 42.3 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 14.8 | 15.7 | 16.6 | 23.4 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 13.9 | 15.1 | 15.9 | 20.9 | 20.00 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 4.8 | 6.3 | 7.3 | 59.2 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 5.2 | 6.6 | 7.5 | 59.4 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 9.1 | 9.9 | 10.6 | 13.9 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 30.1 | 31.9 | 33.1 | 66.6 | 50.00 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 29.4 | 31.1 | 32.2 | 39.3 | 50.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 10.9 | 13.3 | 32.0 | 37.2 | 2.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 11.1 | 35.1 | 58.6 | 65.6 | 0.20 | 0.00 | 0 |

Notes: `cache=hit` repeats identical URLs, so repeated requests exercise the configured page cache; `cache=miss` uses the benchmark-only cache bypass, leaving the page number and SQL workload unchanged. Cold runs start right after an API restart with no warm-up; the Postgres buffer cache is not dropped. Rows with dropped iterations or non-zero error rates were not sustainable at the target rate.

## M7: database cost

[MEASURE] not collected

Top 10 statements by mean time after the read-only k6 phase (stats reset before it):

[MEASURE] not collected

Prisma-generated SQL for each endpoint was captured in `sql/prisma-queries.log`.

## M8: rebuildLeaderboard()

[MEASURE] not collected

## M10: ingestion (mock platform: 300 ms latency, 2% injected errors)

[MEASURE] not collected

## M11: data freshness

[MEASURE] The age of the latest data is exported as upsprint_data_freshness_seconds.

## M12: storage

[MEASURE] not collected

## M13: API process memory (RSS)

Peak RSS during read-only load phase: 287 MB; whole run (includes rebuild, connect, sync): 287 MB (1477 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

[MEASURE] not collected

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

