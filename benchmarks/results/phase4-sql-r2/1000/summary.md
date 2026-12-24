# Benchmark summary: phase4-sql-r2 / 1000 users

Generated 2026-12-24T14:56:24.972Z by scripts/summarize.ts from the raw files in this directory.

## Machine and run

```
label: phase4-sql-r2
users: 1000
date_utc: 2026-12-24T14:30:41Z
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
leaderboard_backend: sql
seed_anchor: 2026-11-12
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
```

Seed:

```
[seed] estimate: ~1,600 accounts, ~11,52,000 snapshot rows, ~1.3 GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)
[seed] 13.7s VACUUM ANALYZE done
[seed] checksum: {"users":"1000","accounts":"1585","snapshots":"1141200","activity":"143874","leaderboard":"919","snapshot_md5_v3":"00c17879a593524d3f544062876f14ae","activity_md5_v3":"c4c31c01443d6810be92b9272ffebfc0","leaderboard_md5":"b9d5878869e93e97906b8d3927d092e2"}
[seed] 15.0s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 4.6 | 6.0 | 6.9 | 49.1 | 50.00 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 7.4 | 8.1 | 8.9 | 29.8 | 50.03 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 5.1 | 6.4 | 7.1 | 42.3 | 50.02 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 7.3 | 8.0 | 8.9 | 11.6 | 50.02 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.5 | 6.6 | 14.0 | 33.2 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 5.1 | 7.1 | 14.7 | 21.0 | 50.02 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 6.1 | 7.2 | 8.0 | 11.3 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 8.8 | 10.6 | 11.9 | 38.1 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 7.9 | 9.2 | 10.1 | 34.6 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 7.4 | 8.9 | 10.4 | 32.7 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 5.8 | 8.1 | 9.4 | 30.6 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 11.9 | 13.8 | 15.3 | 17.5 | 20.00 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 10.5 | 13.2 | 14.9 | 18.4 | 20.02 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 4.6 | 6.1 | 7.2 | 52.6 | 50.03 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 5.1 | 6.5 | 7.7 | 52.5 | 50.02 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 6.0 | 6.7 | 8.6 | 12.4 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 7.1 | 7.7 | 8.2 | 27.5 | 50.03 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 7.1 | 7.6 | 8.2 | 12.8 | 50.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 10.0 | 12.3 | 28.8 | 29.6 | 2.00 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 11.3 | 32.4 | 33.5 | 33.8 | 0.21 | 0.00 | 0 |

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

Peak RSS during read-only load phase: 303 MB; whole run (includes rebuild, connect, sync): 303 MB (1474 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

[MEASURE] not collected

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

