# Benchmark summary: phase4-sql-r3 / 10000 users

Generated 2026-12-24T19:00:59.676Z by scripts/summarize.ts from the raw files in this directory.

## Machine and run

```
label: phase4-sql-r3
users: 10000
date_utc: 2026-12-24T18:32:53Z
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
seed_anchor: 2026-11-13
seed_args: 
knobs: WARMUP_S=30 DURATION_S=60 COLD_DURATION_S=30 G500_DURATION_S=120 SYNC_SAMPLE=300 SYNC_FULL= QUICK=
postgres: PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
postgres_container_limits: nano_cpus=2000000000 memory=2147483648
```

Seed:

```
[seed] estimate: ~16,000 accounts, ~1,15,20,000 snapshot rows, ~12.9 GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)
[seed] 142.1s VACUUM ANALYZE done
[seed] checksum: {"users":"10000","accounts":"15958","snapshots":"11489760","activity":"1435258","leaderboard":"9253","snapshot_md5_v3":"17e2ebe7412a072189b854c85cbd9656","activity_md5_v3":"ae081138d21a46e51fba32e599e91853","leaderboard_md5":"9d2b549cc3c546c034b5e925508484c1"}
[seed] 155.5s done
```

## Load tests (k6, constant arrival rate; latency in ms)

| Metric | Script | Mode | Cache | Variant | Target rate | p50 | p95 | p99 | max | Achieved req/s | Unexpected-status % | Dropped iters |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M1 | m1-global | cold | hit | - | 50/1s | 4.7 | 6.1 | 6.8 | 64.7 | 50.00 | 0.00 | 0 |
| M1 | m1-global | cold | miss | - | 50/1s | 30.8 | 32.3 | 34.0 | 62.1 | 50.03 | 0.00 | 0 |
| M1 | m1-global | warm | hit | - | 50/1s | 4.9 | 6.2 | 7.4 | 100.1 | 50.00 | 0.00 | 0 |
| M1 | m1-global | warm | miss | - | 50/1s | 30.3 | 32.1 | 34.2 | 65.2 | 50.02 | 0.00 | 0 |
| M2 | m2-filtered | cold | hit | - | 50/1s | 4.4 | 6.5 | 16.8 | 36.2 | 50.03 | 0.00 | 0 |
| M2 | m2-filtered | warm | hit | - | 50/1s | 4.9 | 6.3 | 18.7 | 23.4 | 50.00 | 0.00 | 0 |
| M2 | m2-filtered | warm | miss | - | 50/1s | 7.3 | 8.5 | 9.0 | 11.9 | 50.02 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-p1 | 20/1s | 8.7 | 10.5 | 12.0 | 46.8 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | cold | hit | codeforces-pdeep | 20/1s | 8.0 | 10.0 | 11.2 | 43.5 | 20.03 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-p1 | 20/1s | 7.9 | 9.3 | 10.1 | 43.3 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | hit | codeforces-pdeep | 20/1s | 7.0 | 8.5 | 9.5 | 42.4 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-p1 | 20/1s | 14.8 | 15.6 | 16.5 | 18.0 | 20.02 | 0.00 | 0 |
| M3 | m3-platform | warm | miss | codeforces-pdeep | 20/1s | 13.9 | 15.2 | 16.0 | 17.3 | 20.00 | 0.00 | 0 |
| M4 | m4-daily-activity | cold | hit | - | 50/1s | 4.7 | 5.9 | 6.8 | 56.5 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | hit | - | 50/1s | 5.0 | 6.3 | 7.3 | 53.6 | 50.00 | 0.00 | 0 |
| M4 | m4-daily-activity | warm | miss | - | 50/1s | 9.1 | 9.9 | 10.7 | 14.9 | 50.02 | 0.00 | 0 |
| M5 | m5-user-rank | cold | - | - | 50/1s | 29.8 | 31.5 | 32.9 | 61.1 | 50.00 | 0.00 | 0 |
| M5 | m5-user-rank | warm | - | - | 50/1s | 29.4 | 31.3 | 32.3 | 42.1 | 50.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g50 | 2/1s | 10.1 | 12.1 | 29.4 | 31.1 | 2.02 | 0.00 | 0 |
| M6 | m6-group | warm | - | g500 | 1/5s | 12.2 | 45.0 | 54.7 | 57.1 | 0.20 | 0.00 | 0 |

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

Peak RSS during read-only load phase: 304 MB; whole run (includes rebuild, connect, sync): 304 MB (1477 samples at 1 Hz; the API is restarted between phases, so this is the peak of any process instance).

## M15: rank consistency

[MEASURE] not collected

## M18: frontend (Lighthouse, mobile)

[MEASURE] not collected (lighthouse not installed or skipped; run benchmarks/lighthouse.sh)

