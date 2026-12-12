"""Write docs/BENCHMARKS.md from saved baseline and Phase 2 summaries."""
import json
import re
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / "benchmarks" / "results"
SIZES = (1000, 10000, 100000)

def read_json(path):
    return json.loads(path.read_text()) if path.is_file() else None

def link(path, label):
    return f"[{label}](../{path.relative_to(ROOT).as_posix()})"

def machine(run):
    path = run / "machine.txt"
    return dict(re.findall(r"^([^:\n]+): (.+)$", path.read_text(), re.M)) if path.is_file() else {}

def numeric(value):
    return f"{value:,.2f}" if value is not None else "—"

def baseline_runs(size):
    return [RESULTS / f"baseline-r{i}" / str(size) for i in (1, 2, 3)]

def run_links(paths, prefix):
    return " ".join(link(path, f"{prefix}{i}") for i, path in enumerate(paths, 1) if path.is_file())

def after_cell(path, formatter):
    record = read_json(path)
    return f"{formatter(record)} {link(path, 'raw')}" if record is not None else "[MEASURE]"

def before_cell(paths, formatter):
    records = [read_json(path) for path in paths]
    values = [formatter(record) for record in records if record is not None]
    if not values:
        return "[MEASURE]"
    return f"{numeric(median(values))} {run_links(paths, 'r')}"

def p95(record):
    return record["latencyMs"].get("p95")

def k6_after(record):
    failed = record.get("unexpectedStatusRate", 0) * 100
    dropped = record.get("droppedIterations", 0)
    return f"{numeric(p95(record))} ms · {numeric(failed)}% unexpected · {dropped} dropped"

def completion(result, metric):
    record = result.get(metric)
    if not record:
        return "—"
    return f"{record['synced']}/{record['candidates']} synced · p95 {numeric(record['p95Ms'])} ms"

rows = [
    ("M1 global leaderboard, warm cache", "m1-global.warm.hit"),
    ("M2 filtered leaderboard, warm cache", "m2-filtered.warm.hit"),
    ("M3 Codeforces page 1, warm cache", "m3-platform.warm.hit.codeforces-p1"),
    ("M4 daily activity, warm cache", "m4-daily-activity.warm.hit"),
    ("M5 user rank, warm", "m5-user-rank.warm"),
    ("M6 50-member group, warm", "m6-group.warm.g50"),
    ("M6 500-member group, warm", "m6-group.warm.g500"),
    ("M9 connect at 1 req/s", "m9-connect.warm"),
    ("M14 burst of 10 connects", "m14-concurrent-connect.warm"),
]

report = [
    "# UpSprint benchmark results", "",
    "The baseline was recorded on `baseline-v1-bench` at `c75dc58`, derived from "
    "`baseline-v1` at `74c6446`. Baseline figures use the median of the three recorded "
    "run-level results. Phase 2 uses one full-duration run per available size. The reduced-history "
    "100,000-user tier uses 30 days and one snapshot per day. [Methodology](../benchmarks/METHODOLOGY.md)", "",
    "## Runs and environment", "",
    "| Users | Baseline reports | Phase 2 report | Phase 2 power |",
    "|---:|---|---|---|",
]
for size in SIZES:
    after = RESULTS / "phase2" / str(size)
    before = run_links([run / "summary.md" for run in baseline_runs(size)], "r") or "[MEASURE]"
    summary = after / "summary.md"
    metadata = machine(after)
    power = re.search(r"'([^']+)'", metadata.get("power", ""))
    after_report = link(summary, "summary") if summary.is_file() else "[MEASURE]"
    report.append(f"| {size:,} | {before} | {after_report} | {power.group(1) if power else '—'} |")
report += [
    "",
    "The historical runs used an Apple M4 with 16 GB RAM, a 2-CPU/2-GiB "
    "Postgres 16 container and AC power. Each Phase 2 summary records the actual "
    "machine information. Compare results in the context of any power and environment differences.",
    "",
    "## k6 response latency",
    "",
    "The table reports HTTP p95 in milliseconds. Phase 2 also shows unexpected-status "
    "rates and dropped iterations. An overloaded run's percentiles include failed responses "
    "and timeouts. All p50/p95/p99 values, request rates, and cache variants are in the run summaries.",
    "",
    "Historical warm misses sometimes reused warm-up cache keys. Phase 2 uses an explicit "
    "benchmark-only bypass. The historical warm-miss figures therefore lack a controlled "
    "before/after comparison. The platform SQL plans remain available independently.",
    "",
]
for size in SIZES:
    after = RESULTS / "phase2" / str(size)
    report += [f"### {size:,} users", "", "| Scenario | Before p95 (ms) | Phase 2 p95 and outcome |", "|---|---:|---|"]
    for label, scenario in rows:
        before = before_cell([r / "k6" / f"{scenario}.json" for r in baseline_runs(size)], p95)
        value = after_cell(after / "k6" / f"{scenario}.json", k6_after)
        report.append(f"| {label} | {before} | {value} |")
    report.append("")

report += [
    "## Account linking outcomes",
    "",
    "Before, HTTP 201 included the snapshot and synchronous leaderboard rebuild. Phase 2 "
    "HTTP 202 measures handle validation and job acceptance. Worker completion below measures "
    "from account creation to a successful snapshot and leaderboard update. The two timings "
    "have different start points and should be read alongside each other.",
    "",
    "| Users | M9 HTTP acceptance | M9 background completion | M14 HTTP success before → after | M14 background completion |",
    "|---:|---|---|---|---|",
]
for size in SIZES:
    after = RESULTS / "phase2" / str(size)
    m9 = after_cell(after / "k6" / "m9-connect.warm.json",
                    lambda r: f"{r['requests']} measured · {numeric(100 * (1 - r['unexpectedStatusRate']))}% accepted")
    m9_sync = after_cell(after / "connect-sync.json", lambda r: completion(r, "m9"))
    m14_sync = after_cell(after / "connect-sync.json", lambda r: completion(r, "m14"))
    m14_paths = [run / "k6" / "m14-concurrent-connect.warm.json" for run in baseline_runs(size)]
    before_bursts = [record for path in m14_paths if (record := read_json(path)) is not None]
    m14_before = (
        f"{median(r.get('connectOk', 0) for r in before_bursts):g}/10 {run_links(m14_paths, 'r')}"
        if before_bursts else "[MEASURE]"
    )
    m14_after = after_cell(after / "k6" / "m14-concurrent-connect.warm.json", lambda r: f"{r.get('connectOk', 0)}/{r['requests']}")
    report.append(f"| {size:,} | {m9} | {m9_sync} | {m14_before} → {m14_after} | {m14_sync} |")

report += [
    "", "## Ingestion and remaining measurements", "",
    "M10 times the same deterministic sample size with a 300 ms mock and 2% injected errors. "
    "The baseline ran the serial sync loop. Phase 2 uses worker queues, per-platform rate limits, "
    "Codeforces batch requests, and retries. The elapsed time is a wall-clock sample measurement.",
    "", "| Users | M10 before (ms) | M10 Phase 2 |",
    "|---:|---:|---|",
]
for size in SIZES:
    after = RESULTS / "phase2" / str(size)
    before = before_cell([r / "sync.json" for r in baseline_runs(size)], lambda r: r["durationMs"])
    value = after_cell(after / "sync.json",
        lambda r: f"{r['accountsSynced']}/{r['accountsProcessed']} accounts synced in {numeric(r['durationMs'])} ms")
    report.append(f"| {size:,} | {before} | {value} |")
report += [
    "", "The per-run summaries link the supporting database plans, rebuild timings, "
    "table sizes, RSS, rank checks, and Lighthouse metrics. The live freshness gauge is "
    "`upsprint_data_freshness_seconds`. A freshness time series under benchmark load is [MEASURE].", "",
]
(ROOT / "docs" / "BENCHMARKS.md").write_text("\n".join(report))
