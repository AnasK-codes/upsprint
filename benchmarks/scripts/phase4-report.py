#!/usr/bin/env python3
"""Update the Phase 4 section of docs/BENCHMARKS.md from complete run triplets."""
import argparse
import json
import math
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / "benchmarks" / "results"
REPORT = ROOT / "docs" / "BENCHMARKS.md"
SIZES = (1000, 10000, 100000)
START, END = "<!-- phase4:begin -->", "<!-- phase4:end -->"
MISSING = "[MEASURE]"

# The labels match the JSON written by k6 without collapsing hit, miss, or deep pages.
METRICS = {
    "m1-global": ("M1 global", "ZSET score ordering and shared page cache"),
    "m2-filtered": ("M2 filtered", "Precomputed batch and branch boards"),
    "m3-platform": ("M3 platform", "Precomputed platform ordering and batched profiles"),
    "m4-daily-activity": ("M4 daily activity", "Precomputed streak and active-day ordering"),
    "m5-user-rank": ("M5 user rank", "ZREVRANK and ZCOUNT replace a SQL ranking window"),
    "m6-group": ("M6 group", "Group ZSETs or a single activity aggregate, with cached pages"),
    "m9-connect": ("M9 connect", "Connect returns 202 and starts no sync until ownership is verified"),
    "m14-concurrent-connect": ("M14 concurrent connect", "Connect returns 202 and starts no sync until ownership is verified"),
}


def read_json(path):
    if not path.exists():
        return None
    return json.loads(path.read_text())


def machine(run):
    path = run / "machine.txt"
    if not path.exists():
        return {}
    return dict(line.split(": ", 1) for line in path.read_text().splitlines() if ": " in line)


def run_info(run, backend=None):
    info = machine(run)
    if not (run / "summary.md").is_file() or "QUICK=1" in info.get("knobs", ""):
        return {}
    if backend:
        events = (run / "events.log").read_text() if (run / "events.log").exists() else ""
        if info.get("leaderboard_backend") != backend or "PHASE read-end" not in events:
            return {}
    return info


def row_runs(size, prefix, backend=None):
    candidates = [RESULTS / f"{prefix}-r{i}" / str(size) for i in range(1, 4)]
    return candidates if all(run_info(run, backend) for run in candidates) else []


def measure(runs, name, key, baseline=False):
    files = [run / name for run in runs]
    rows = [read_json(item) for item in files]
    if len(rows) != 3 or any(row is None for row in rows):
        return None
    values = [key(row) for row in rows]
    if any(value is None or not math.isfinite(value) for value in values):
        return None
    errors = [row.get("unexpectedStatusRate", 0) for row in rows]
    failed = [row.get("httpFailedRate", 0) for row in rows]
    drops = [row.get("droppedIterations", 0) for row in rows]
    overloaded = max(errors + failed + drops) > 0
    # Baseline M14 reports one successful connection, independently of latency.
    if baseline and name.startswith("k6/m14"):
        overloaded |= any(row.get("connectFail", 0) > 0 for row in rows)
    return statistics.median(values), files, overloaded


def format_measure(value):
    if value is None:
        return MISSING
    number, files, overloaded = value
    links = " ".join(f"[r{i}]({item.relative_to(ROOT).as_posix().replace('benchmarks/', '../benchmarks/', 1)})"
                     for i, item in enumerate(files, 1))
    return f"{number:,.2f}{' †' if overloaded else ''} {links}"


def compare(before, sql, redis, same_build):
    if redis is None:
        return MISSING
    flags = []
    if before is not None and redis[0] > before[0]:
        flags.append("Redis slower than baseline")
    if sql is not None and same_build and redis[0] > sql[0]:
        flags.append("Redis slower than SQL")
    if any(value and value[2] for value in (before, sql, redis)):
        flags.append("one or more runs had errors or drops")
    if sql and not same_build:
        flags.append("SQL control build differs")
    return ", ".join(flags) if flags else "See linked runs"


def chart(points):
    if len(points) < 2:
        return ["The p95 chart is [MEASURE]. It needs baseline and Redis medians at two or more dataset sizes.", ""]
    labels = ", ".join(f'"{size:,}"' for size, _, _ in points)
    before = ", ".join(f"{value:.2f}" for _, value, _ in points)
    after = ", ".join(f"{value:.2f}" for _, _, value in points)
    maximum = max(max(first, second) for _, first, second in points)
    return [
        "Warm-cache M1 p95 by dataset size. The first line is baseline and the second is Phase 4 Redis.", "",
        "```mermaid", "xychart-beta", '  title "Global leaderboard p95"', f"  x-axis [{labels}]",
        f'  y-axis "Milliseconds" 0 --> {math.ceil(maximum * 1.1)}', f"  line [{before}]", f"  line [{after}]", "```", "",
    ]


def scenarios(baseline, sql, redis):
    names = {item.name for run in baseline + sql + redis for item in (run / "k6").glob("*.json")}
    if not names:
        names = {
            "m1-global.warm.hit.json", "m2-filtered.warm.hit.json", "m3-platform.warm.hit.codeforces-p1.json",
            "m4-daily-activity.warm.hit.json", "m5-user-rank.warm.json", "m6-group.warm.g50.json",
            "m6-group.warm.g500.json", "m9-connect.warm.json", "m14-concurrent-connect.warm.json",
        }
    return sorted(
        (name for name in names if name.split(".")[0] in METRICS),
        key=lambda name: (int(name.split("-")[0][1:]), name),
    )


def build():
    lines = [
        START, "## Phase 4 leaderboard benchmarks", "",
        "HTTP p95 is in milliseconds. Every number is the median of three completed runs. "
        "† marks errors or dropped iterations. Compare cache-miss SQL and Redis rows to isolate ranking work. "
        "Historical warm misses are excluded from baseline comparisons because they could reuse warm-up pages.", "",
    ]
    points, timing = [], []
    for size in SIZES:
        baseline = row_runs(size, "baseline")
        sql = row_runs(size, "phase4-sql", "sql")
        redis = row_runs(size, "phase4-redis", "redis")
        phase4 = [machine(run) for run in sql + redis]
        builds = {info.get("git_sha", "?") for info in phase4}
        same_build = len(builds) == 1 and "?" not in builds and all(info.get("git_dirty_files") == "0" for info in phase4)
        lines += [f"### {size:,} users", ""]
        if builds:
            detail = ", ".join(f"`{build}`" for build in sorted(builds))
            lines += [f"Recorded Phase 4 builds {detail}." + ("" if same_build else " The SQL control is not a verified clean same-build comparison."), ""]
        lines += [
            "| Scenario | Before | After SQL | After Redis | Outcome |",
            "|---|---:|---:|---:|---|",
        ]
        for name in scenarios(baseline, sql, redis):
            metric, suffix = name.removesuffix(".json").split(".", 1)
            path = f"k6/{name}"
            p95 = lambda row: row.get("latencyMs", {}).get("p95")
            first = None if ".warm.miss." in name else measure(baseline, path, p95, baseline=True)
            sql_measure = measure(sql, path, p95)
            after = measure(redis, path, p95)
            description, _ = METRICS[metric]
            outcome = compare(first, sql_measure, after, same_build)
            if metric in ("m9-connect", "m14-concurrent-connect"):
                outcome = "Not like-for-like with baseline: no sync runs before ownership is verified"
            lines.append(f"| {description} ({suffix}) | {format_measure(first)} | {format_measure(sql_measure)} | "
                         f"{format_measure(after)} | {outcome} |")
            if name == "m1-global.warm.hit.json" and first and after:
                points.append((size, first[0], after[0]))
        lines.append("")
        timing.append((size,
                       measure(redis, "rebuild.json", lambda row: statistics.median(
                           values) if (values := [r["reconcileMs"] for r in row["runs"] if r.get("reconcileMs") is not None]) else None),
                       measure(redis, "phase4-projection.json", lambda row: row.get("m8UserMedianMs")),
                       measure(redis, "phase4-projection.json", lambda row: row.get("m11MedianMs"))))
    lines += chart(points)
    lines += [
        "### Projection timing and freshness", "",
        "| Users | M8 full Redis reconciliation (ms) | M8 per-user update (ms) | M11 DB commit to HTTP visibility (ms) |",
        "|---:|---:|---:|---:|",
        *(f"| {size:,} | {format_measure(full)} | {format_measure(user)} | {format_measure(freshness)} |"
          for size, full, user, freshness in timing), "",
        "M11 also includes the configured platform polling interval, upstream sync, and any queue backlog. "
        "The table measures the downstream step.", "",
        "### Changes to check against the measurements", "",
        *(f"- {title}: {rationale}." for title, rationale in METRICS.values()), "",
        "The shared privacy check queries PostgreSQL for displayed user IDs. Cold Redis calls, cache misses, and SQL "
        "fallback add work. Inspect the linked raw results before attributing regressions. "
        "[Leaderboard design](adr/0002-leaderboard-serving-and-caching.md)", "", END,
    ]
    return "\n".join(lines)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--write", action="store_true", help="Replace the generated section in docs/BENCHMARKS.md")
    args = cli.parse_args()
    section = build()
    if args.write:
        original = REPORT.read_text()
        if START in original:
            start, end = original.index(START), original.index(END) + len(END)
            REPORT.write_text(original[:start] + section + original[end:])
        else:
            REPORT.write_text(original.rstrip() + "\n\n" + section + "\n")
    else:
        print(section)
