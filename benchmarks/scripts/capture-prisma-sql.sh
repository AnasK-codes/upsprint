#!/usr/bin/env bash
# Captures the SQL Prisma generates for each read endpoint (query text is logged only for this capture). Output: sql/captured/prisma-queries.log, one block per endpoint.
# This restarts the API with NODE_ENV=development for a few requests only; never use that mode for measurements.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$HERE/sql/captured"; mkdir -p "$OUT"
LOG="$(mktemp)"; trap 'rm -f "$LOG"' EXIT
FIX="$HERE/k6/fixtures.json"
fx() { python3 -c "import json,sys;f=json.load(open('$FIX'));print(eval(sys.argv[1]))" "$1"; }
USER_ID="$(fx "f['rankUsers'][0]")"
G50="$(fx "f['groups']['g50']['groupId']")"; T50="$(fx "f['groups']['g50']['token']")"
G500="$(fx "f['groups']['g500']['groupId']")"; T500="$(fx "f['groups']['g500']['token']")"
DEEP="$(fx "f['deepPage']['codeforces']")"
B="$(fx "f['filters'][0]['batch']")"; BR="$(fx "f['filters'][0]['branch']")"
API="http://localhost:${PORT:-4000}"
BENCH_CAPTURE_QUERIES=true LOG_LEVEL=debug API_LOG="$LOG" "$HERE/scripts/api.sh" restart
: > "$OUT/prisma-queries.log"
: > "$OUT/prisma-queries.jsonl"
hit() { # label, curl args...
  local label="$1"; shift
  : > "$LOG"; curl -s -o /dev/null "$@"; sleep 0.5
  python3 - "$LOG" "$label" "$OUT/prisma-queries.jsonl" >>"$OUT/prisma-queries.log" <<'PYSQL'
import json
import sys
print("###", sys.argv[2])
with open(sys.argv[3], "a") as output:
    for line in open(sys.argv[1]):
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if row.get("message") == "Prisma query":
            print(row["query"])
            if row["query"].lstrip().upper().startswith("SELECT"):
                params = row.get("params") or []
                if isinstance(params, str):
                    params = json.loads(params)
                print(json.dumps({"route": sys.argv[2], "sql": row["query"], "params": params}), file=output)
print()
PYSQL
}
hit "GET /leaderboard (global page 1)"                          "$API/leaderboard?page=1&limit=50"
hit "GET /leaderboard?batch=$B&branch=$BR"                      "$API/leaderboard?batch=$B&branch=$BR&page=1&limit=50"
hit "GET /leaderboard?platform=codeforces (page 1)"            "$API/leaderboard?platform=codeforces&page=1&limit=50"
hit "GET /leaderboard?platform=codeforces (deep)"              "$API/leaderboard?platform=codeforces&page=$DEEP&limit=50"
hit "GET /leaderboard/leetcode"                                "$API/leaderboard/leetcode?page=1&limit=50"
hit "GET /leaderboard/daily-activity"                           "$API/leaderboard/daily-activity?page=1&limit=50"
hit "GET /leaderboard/user/$USER_ID"                            "$API/leaderboard/user/$USER_ID"
hit "GET /groups/$G50/leaderboard (50 members)"                 -H "Authorization: Bearer $T50" -H "Cookie: token=$T50" "$API/groups/$G50/leaderboard"
hit "GET /groups/$G500/leaderboard (500 members)"               -H "Cookie: token=$T500" "$API/groups/$G500/leaderboard"
"$HERE/scripts/api.sh" stop
echo "[capture] wrote $OUT/prisma-queries.log"
