// Mock LeetCode / Codeforces / CodeChef for benchmarks. node:http only.
// Env: MOCK_PORT (4100), MOCK_LATENCY_MS (0), MOCK_JITTER_MS (0), MOCK_ERROR_RATE (0..1), MOCK_SEED (1)
import http from "node:http";
import { URL } from "node:url";
import {
  DAY, dayStart, mulberry32, profileFor, calendarString,
  leetcodeData, codeforcesUser, codechefHtml, codeforcesSubmissions,
} from "../lib/gen.mjs";

const PORT = Number(process.env.MOCK_PORT ?? 4100);
const LATENCY = Number(process.env.MOCK_LATENCY_MS ?? 0);
const JITTER = Number(process.env.MOCK_JITTER_MS ?? 0);
const ERROR_RATE = Number(process.env.MOCK_ERROR_RATE ?? 0);
const rng = mulberry32(Number(process.env.MOCK_SEED ?? 1));

const control = { failNext: 0, failStatus: 500, latencyMs: null };
const stats = { total: 0, errors: 0, leetcode: 0, codeforces: 0, codechef: 0 };
const today = () => dayStart(Math.floor(Date.now() / 1000));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readBody(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => resolve(b));
  });
}

const json = (res, code, obj) => {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://mock");
  if (url.pathname === "/__health") return json(res, 200, { ok: true });
  if (url.pathname === "/__stats") return json(res, 200, stats);
  // Test control (integration tests): POST /__control {"failNext": n, "failStatus": 500, "latencyMs": n}
  // makes the next n platform requests return failStatus; POST /__reset clears control state and stats.
  if (url.pathname === "/__control" && req.method === "POST") {
    Object.assign(control, JSON.parse((await readBody(req)) || "{}"));
    return json(res, 200, control);
  }
  if (url.pathname === "/__reset" && req.method === "POST") {
    Object.assign(control, { failNext: 0, failStatus: 500, latencyMs: null });
    for (const k of Object.keys(stats)) stats[k] = 0;
    return json(res, 200, control);
  }

  stats.total++;
  const delay = (control.latencyMs ?? LATENCY) + (JITTER ? Math.round((rng() * 2 - 1) * JITTER) : 0);
  if (delay > 0) await sleep(delay);
  if (control.failNext > 0) {
    control.failNext--;
    stats.errors++;
    return json(res, control.failStatus, { error: "mock controlled failure" });
  }
  if (ERROR_RATE > 0 && rng() < ERROR_RATE) {
    stats.errors++;
    return json(res, 500, { error: "mock injected failure" });
  }

  try {
    if (req.method === "POST" && url.pathname === "/graphql") {
      stats.leetcode++;
      const { variables } = JSON.parse((await readBody(req)) || "{}");
      const username = String(variables?.username ?? "");
      if (!username || username.startsWith("nouser_")) {
        return json(res, 200, { data: { matchedUser: null, userContestRanking: null } });
      }
      const end = today();
      const p = profileFor(username, end).leetcode;
      const data = leetcodeData(username, p, calendarString(p.activity, end));
      data.matchedUser.tagProblemCounts = {
        fundamental: [{ tagSlug: "array", problemsSolved: Math.floor(p.total / 3) }],
        intermediate: [{ tagSlug: "binary-search", problemsSolved: Math.floor(p.total / 8) }],
        advanced: [],
      };
      data.userContestRankingHistory = [1, 2].map((round) => ({
        attended: true, rating: (p.rating ?? 1500) - (2 - round) * 20,
        ranking: 100 + round, contest: { title: `Mock Weekly Contest ${round}`, startTime: end - (3 - round) * 7 * DAY },
      }));
      return json(res, 200, { data });
    }

    if (req.method === "GET" && url.pathname === "/api/user.status") {
      const handle = url.searchParams.get("handle") ?? "";
      if (!handle || handle.startsWith("nouser_")) {
        return json(res, 400, { status: "FAILED", comment: "User not found" });
      }
      const from = Math.max(1, Number(url.searchParams.get("from") ?? 1));
      const count = Number(url.searchParams.get("count") ?? 100);
      const day = today();
      const end = Math.floor(Date.now() / 1000) < day + 23 * 3600 ? day - DAY : day;
      return json(res, 200, { status: "OK", result: codeforcesSubmissions(handle, end).slice(from - 1, from - 1 + count) });
    }

    if (req.method === "GET" && url.pathname === "/api/user.rating") {
      const handle = url.searchParams.get("handle") ?? "";
      if (!handle || handle.startsWith("nouser_")) {
        return json(res, 400, { status: "FAILED", comment: "User not found" });
      }
      const rating = profileFor(handle, today()).codeforces.rating;
      return json(res, 200, { status: "OK", result: [1, 2].map((round) => ({
        contestId: 1000 + round, contestName: `Mock Codeforces Round ${round}`, rank: 120 - round,
        oldRating: rating - (3 - round) * 20, newRating: rating - (2 - round) * 20,
        ratingUpdateTimeSeconds: today() - (3 - round) * 7 * DAY,
      })) });
    }

    if (req.method === "GET" && url.pathname === "/api/user.info") {
      stats.codeforces++;
      // Like the real API, "h1;h2;..." looks up several handles and ONE unknown handle fails the whole call.
      const handles = (url.searchParams.get("handles") ?? "").split(";").filter(Boolean);
      const bad = handles.find((h) => h.startsWith("nouser_"));
      if (handles.length === 0 || bad) {
        return json(res, 400, { status: "FAILED", comment: `handles: User with handle ${bad ?? ""} not found` });
      }
      const nowUnix = Math.floor(Date.now() / 1000);
      return json(res, 200, {
        status: "OK",
        result: handles.map((h) => codeforcesUser(h, profileFor(h, today()).codeforces, nowUnix)),
      });
    }

    const m = url.pathname.match(/^\/users\/([^/]+)$/);
    if (req.method === "GET" && m) {
      stats.codechef++;
      const username = decodeURIComponent(m[1]);
      if (username.startsWith("nouser_")) {
        res.writeHead(404, { "Content-Type": "text/html" });
        return res.end("<html><body>Not found</body></html>");
      }
      const html = codechefHtml(username, profileFor(username, today()).codechef);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": Buffer.byteLength(html) });
      return res.end(html);
    }

    json(res, 404, { error: "not found" });
  } catch (e) {
    json(res, 500, { error: String(e?.message ?? e) });
  }
});

server.listen(PORT, () => {
  console.log(`[mock-platforms] :${PORT} latency=${LATENCY}ms jitter=${JITTER}ms errorRate=${ERROR_RATE}`);
});
