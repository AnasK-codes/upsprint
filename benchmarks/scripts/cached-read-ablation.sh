#!/usr/bin/env bash
# Where does the time go on a cached leaderboard read? Runs M1 (global page 1, warm cache) with each
# per-request database check switched off in turn. The switches are patched into the built
# backend/dist only; the source is untouched and the backend is rebuilt on exit.
#   benchmarks/scripts/cached-read-ablation.sh [users]
# Needs a running, seeded bench stack (see run-all.sh) and k6/fixtures.json.
# Env: PORT=4010 ROUNDS=3 WARMUP_S=10 DURATION_S=30 LEADERBOARD_BACKEND=redis OUT=...
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
USERS="${1:-10000}"; ROUNDS="${ROUNDS:-3}"
OUT="${OUT:-$HERE/results/cached-read-ablation/$USERS}"
export PORT="${PORT:-4010}" LEADERBOARD_BACKEND="${LEADERBOARD_BACKEND:-redis}" EVENT_BACKBONE=off
export DATABASE_URL="postgresql://bench:bench@localhost:5433/upsprint_bench" REDIS_URL="redis://127.0.0.1:6383"
export JWT_SECRET="${JWT_SECRET:-bench-secret}" COMPOSE_PROJECT_NAME="${BENCH_COMPOSE_PROJECT:-upsprint-phase2-bench}"
export BENCH_RUN_DIR="$HERE/.run"
[ -e "$OUT" ] && { echo "$OUT exists" >&2; exit 1; }
mkdir -p "$OUT"
export API_LOG="$OUT/api.log"
cd "$HERE"
SERVICE="$HERE/../backend/dist/leaderboard/service.js"

(cd ../backend && npm run -s build)
cleanup() { scripts/api.sh stop; (cd "$HERE/../backend" && npm run -s build); }
trap cleanup EXIT

node - "$SERVICE" <<'JS'
const fs = require("node:fs");
const file = process.argv[2];
let code = fs.readFileSync(file, "utf8");
const patch = (from, to) => {
  if (!code.includes(from)) throw new Error(`Cannot patch, not found: ${from}`);
  code = code.replace(from, to);
};
patch("if (process.env.REDIS_URL && await prisma.user.findFirst(",
  "if (process.env.REDIS_URL && !process.env.ABLATE_PENDING && await prisma.user.findFirst(");
patch("async function currentlyVisible(board, userIds) {",
  "async function currentlyVisible(board, userIds) {\n    if (process.env.ABLATE_VISIBILITY) return true;");
fs.writeFileSync(file, code);
JS

{
  echo "date_utc: $(date -u +%FT%TZ)"
  echo "git_sha: $(git -C .. rev-parse HEAD)"
  echo "git_dirty_files: $(git -C .. status --porcelain -- backend benchmarks frontend | grep -v '^??' | wc -l | tr -d ' ')"
  echo "cpu_model: $(sysctl -n machdep.cpu.brand_string)"
  echo "os: $(sw_vers -productName) $(sw_vers -productVersion)"
  echo "node: $(node -v)"; echo "k6: $(k6 version | head -1)"
  echo "docker_vm: $(docker info --format 'cpus={{.NCPU}} mem_bytes={{.MemTotal}}')"
  echo "other_containers: $(docker ps --format '{{.Names}}' | grep -v "^$COMPOSE_PROJECT_NAME" | tr '\n' ' ')"
  echo "power: $(pmset -g batt | head -1)"
  echo "users: $USERS"; echo "leaderboard_backend: $LEADERBOARD_BACKEND"
  echo "knobs: ROUNDS=$ROUNDS WARMUP_S=${WARMUP_S:-10} DURATION_S=${DURATION_S:-30}"
} >"$OUT/machine.txt"

psqlb() { docker compose -f docker-compose.bench.yml exec -T db psql -U bench -d upsprint_bench -tA -F ' | ' -c "$1"; }

for round in $(seq 1 "$ROUNDS"); do
  for v in "current||" "no-pending-check|1|" "no-visibility-check||1" "neither|1|1"; do
    IFS='|' read -r name pending visibility <<<"$v"
    ABLATE_PENDING="$pending" ABLATE_VISIBILITY="$visibility" scripts/api.sh restart
    psqlb "select pg_stat_statements_reset()" >/dev/null
    dir="$OUT/$name/r$round"; mkdir -p "$dir"
    BASE_URL="http://localhost:$PORT" OUT_DIR="$dir" MODE=warm CACHE=hit WARMUP_S="${WARMUP_S:-10}" \
      DURATION_S="${DURATION_S:-30}" k6 run -q k6/m1-leaderboard-global.js >"$dir/k6.log" 2>&1
    psqlb "select calls, round(mean_exec_time::numeric,3), left(regexp_replace(query,'\s+',' ','g'),160) from pg_stat_statements where query ilike '%\"User\"%' order by calls desc limit 8" >"$dir/pg-statements.txt"
    echo "done $name r$round"
  done
done

# Floor (full middleware stack, no I/O) and the cost of one round trip to each store.
scripts/api.sh restart
for round in $(seq 1 "$ROUNDS"); do
  dir="$OUT/ping/r$round"; mkdir -p "$dir"
  BASE_URL="http://localhost:$PORT" OUT_DIR="$dir" MODE=warm WARMUP_S="${WARMUP_S:-10}" \
    DURATION_S="${DURATION_S:-30}" k6 run -q k6/ping.js >"$dir/k6.log" 2>&1
done
scripts/api.sh stop
node scripts/roundtrip.mjs "$OUT/roundtrip.json"

node - "$OUT" <<'JS' | tee "$OUT/summary.md"
const fs = require("node:fs"), path = require("node:path");
const out = process.argv[2];
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log("| Variant | median ms | p95 ms | p95 per round |\n|---|---|---|---|");
for (const name of ["current", "no-pending-check", "no-visibility-check", "neither", "ping"]) {
  const runs = fs.readdirSync(path.join(out, name)).sort().map((r) => {
    const dir = path.join(out, name, r);
    const file = fs.readdirSync(dir).find((f) => f.endsWith(".json"));
    return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  });
  const pick = (stat) => runs.map((r) => r.latencyMs[stat]);
  if (runs.some((r) => r.httpFailedRate || r.unexpectedStatusRate || r.droppedIterations)) throw new Error(`Errors in ${name}`);
  console.log(`| ${name} | ${median(pick("p50")).toFixed(2)} | ${median(pick("p95")).toFixed(2)} | ${pick("p95").map((v) => v.toFixed(2)).join(", ")} |`);
}
JS
