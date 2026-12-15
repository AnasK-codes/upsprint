#!/usr/bin/env bash
# M18: frontend Lighthouse (mobile preset, production build) for /, /leaderboard, /profile.
#   benchmarks/lighthouse.sh <label> [outDir]       (outDir default: benchmarks/results/<label>/lighthouse)
# Needs: the seeded bench API on :4000 (scripts/api.sh start), fixtures (k6/fixtures.json), Google Chrome, and
# lighthouse available to `npx` WITHOUT downloading (we never install silently): `npm i -D lighthouse` in benchmarks/.
# Env: LH_RUNS=3 FRONTEND_PORT=3000 API_URL=http://localhost:4000 CHROME_PATH=... SKIP_BUILD=1
# FE_DIR overrides the frontend for comparisons. LH_LOCAL_FIXTURE=1 uses the bundled loopback fixture.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LABEL="${1:?usage: lighthouse.sh <label> [outDir]}"
OUT="${2:-$HERE/results/$LABEL/lighthouse}"
RUNS="${LH_RUNS:-3}"; PORT="${FRONTEND_PORT:-3000}"; API_URL="${API_URL:-http://localhost:4000}"
FE="${FE_DIR:-$HERE/../frontend/my-app}"
mkdir -p "$OUT/reports"
OUT="$(cd "$OUT" && pwd)"

if ! (cd "$HERE" && npx --no-install lighthouse --version >/dev/null 2>&1); then
  echo "lighthouse is not installed. Install it locally first (it is not installed automatically):" >&2
  echo "    cd benchmarks && npm install --save-dev lighthouse" >&2
  exit 3
fi
if [ -z "${CHROME_PATH:-}" ] && [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]; then
  export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
fi
curl -sf "$API_URL/leaderboard/ping" >/dev/null || { echo "API not reachable at $API_URL" >&2; exit 1; }

# 1. production build against the seeded API (NEXT_PUBLIC_API_URL is baked in at build time)
if [ -z "${SKIP_BUILD:-}" ]; then
  (cd "$FE" && NEXT_PUBLIC_API_URL="$API_URL" npx next build) 2>&1 | tee "$OUT/next-build.log"
fi

# 2. serve it
if lsof -ti "tcp:$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Frontend port $PORT is already in use" >&2; exit 1
fi
(cd "$FE" && NEXT_PUBLIC_API_URL="$API_URL" exec node node_modules/next/dist/bin/next start -p "$PORT") >"$OUT/next-start.log" 2>&1 &
NEXT_PID=$!
echo "$NEXT_PID" >"$OUT/next.pid"
cleanup() { kill "$NEXT_PID" 2>/dev/null || true; }
trap cleanup EXIT
for _ in $(seq 1 60); do curl -sf "http://localhost:$PORT/" >/dev/null && break; sleep 1; done
curl -sf "http://localhost:$PORT/" >/dev/null || { echo "next start did not come up; see $OUT/next-start.log" >&2; exit 1; }

node "$HERE/scripts/first-load-js.mjs" "$FE" "$OUT/first-load-js.json" "http://localhost:$PORT"

# 3. Use either the local deterministic fixture or a seeded benchmark session.
if [ "${LH_LOCAL_FIXTURE:-0}" = 1 ]; then
  case "$API_URL" in
    http://localhost:*|http://127.0.0.1:*) ;;
    *) echo "The local fixture requires a loopback API URL." >&2; exit 1 ;;
  esac
  # The baseline tag checks for the presence of a session cookie in middleware.
  HEADERS='{"x-upsprint-fixture":"benchmark","Cookie":"token=phase5-fixture"}'
else
  USER_ID="$(node -p 'require(process.argv[1]).rankUsers[0]' "$HERE/k6/fixtures.json")"
  TOKEN="$(cd "$HERE" && JWT_SECRET="${JWT_SECRET:-bench-secret}" npx tsx scripts/jwt.ts "$USER_ID" 86400)"
  HEADERS="{\"Cookie\":\"token=$TOKEN\"}"
fi

# 4. lighthouse x RUNS per page
for page in home:/ leaderboard:/leaderboard profile:/profile; do
  name="${page%%:*}"; path="${page#*:}"
  for i in $(seq 1 "$RUNS"); do
    echo "[lighthouse] $name run $i"
    (cd "$HERE" && npx --no-install lighthouse "http://localhost:$PORT$path" \
      --form-factor=mobile --screenEmulation.mobile --only-categories=performance,accessibility \
      --output=json --output-path="$OUT/reports/$name-$i.json" --quiet \
      --extra-headers="$HEADERS" \
      --chrome-flags="--headless=new --no-sandbox")
    node --input-type=module - "$OUT/reports/$name-$i.json" "http://localhost:$PORT$path" <<'JS'
import fs from "node:fs";
const [file, expected] = process.argv.slice(2);
const report = JSON.parse(fs.readFileSync(file, "utf8"));
const final = report.finalDisplayedUrl ?? report.finalUrl;
if (final !== expected || report.runtimeError || !report.categories.performance || !report.categories.accessibility) {
  throw new Error(`Invalid Lighthouse run: expected ${expected}, measured ${final}`);
}
JS
  done
done

# 5. medians + first-load JS
node "$HERE/scripts/lh-summary.mjs" "$OUT" "$OUT/first-load-js.json"
