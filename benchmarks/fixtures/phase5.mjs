// Local frontend-only fixture. The session header enables a synthetic user on this loopback server.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const port = Number(process.env.PHASE5_API_PORT ?? 4357);
const avatar = readFileSync(new URL("../../frontend/my-app/public/icon-circle.png", import.meta.url));
const names = ["Ananya Rao", "Ishan Mehta", "Mira Kapoor", "Arjun Gupta", "Dev Patel"];
const verifiedAt = "2026-10-10T05:00:00Z";
const accounts = [
  { id: 1, platform: "leetcode", username: "dev_pat", verifiedAt, syncStatus: "OK", lastSyncedAt: verifiedAt },
  { id: 2, platform: "codeforces", username: "dev_cf", verifiedAt: null, syncStatus: "PENDING_SYNC" },
];
const profile = {
  id: 5, name: names[4], email: "dev@example.test", batch: "2027", branch: "CSE",
  avatarUrl: `http://localhost:${port}/avatar.png`, accounts, onboardingStep: 4,
  combinedStreak: 7, timezone: "Asia/Kolkata", leaderboardVisibility: "GLOBAL_AND_GROUPS", createdAt: verifiedAt,
};
const rows = Array.from({ length: 30 }, (_, index) => ({
  id: index + 1, rank: index + 1, position: index + 1, score: 1916 - index * 33.5, currentStreak: 7,
  scoreType: "normalized",
  user: { id: index + 1, name: names[index % names.length], avatarUrl: null, branch: "CSE", batch: "2027" },
}));
const activity = [{
  id: "solve-1", type: "solve", title: "Solved 3 problems", description: "Practice on LeetCode",
  date: verifiedAt, timestamp: Date.parse(verifiedAt),
}];
const group = { id: 1, name: "Algorithms Lab", description: "Weekly practice for the study circle.", code: "ALGO2026", createdAt: verifiedAt };

createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://localhost");
  res.setHeader("access-control-allow-origin", req.headers.origin ?? "*");
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("access-control-allow-headers", "content-type, x-upsprint-fixture, authorization");
  res.setHeader("access-control-allow-methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader("vary", "Origin");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const send = (data, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
  const session = req.headers["x-upsprint-fixture"];
  if (pathname === "/avatar.png") return res.writeHead(200, { "content-type": "image/png" }).end(avatar);
  if (pathname === "/leaderboard/ping") return send({ ok: true });
  if (pathname === "/users/me") {
    const step = /^onboarding-([0-3])$/.exec(String(session));
    return session ? send({ ...profile, onboardingStep: step ? Number(step[1]) : 4 }) : send({ message: "Sign in required" }, 401);
  }
  if (pathname === "/auth/exchange") return send({ message: "Invalid or expired sign-in link" }, 400);
  if (pathname === "/users/activity") return send(activity);
  if (pathname === "/notifications") return send({ notifications: [], nextCursor: null, unread: 0 });
  if (pathname === "/notifications/stream") return res.writeHead(200, { "content-type": "text/event-stream" }).end("event: end\ndata: {}\n\n");
  if (pathname === "/users/5/badges") return send({ earned: [], locked: [] });
  if (pathname === "/groups/me") return send([group]);
  if (pathname === "/groups/1/members") return send([
    { id: 1, role: "ADMIN", joinedAt: verifiedAt, user: profile },
    { id: 2, role: "MEMBER", joinedAt: verifiedAt, user: rows[0].user },
  ]);
  if (pathname === "/stats/public") return send({ users: 1000, linkedAccounts: 1600, problemsTracked: 22000, activeStreaks: 200 });
  if (pathname === "/leaderboard/search") return send([{ id: 1, name: names[0], handle: "ananya", platform: "leetcode" }]);
  if (pathname === "/leaderboard/stream") return res.writeHead(200, { "content-type": "text/event-stream" }).end("event: end\ndata: {}\n\n");
  if (pathname.startsWith("/leaderboard/top/")) return send(rows.slice(0, Number(pathname.split("/").at(-1))));
  if (/^\/leaderboard\/user\/\d+$/.test(pathname) || pathname === "/groups/1/leaderboard/me") {
    const row = pathname.startsWith("/groups") ? rows[4] : rows[Number(pathname.split("/").at(-1)) - 1];
    if (!row) return send({ message: "User not found or hidden" }, 404);
    return send({ ...row, user: { ...row.user, accounts: accounts.slice(0, 1) } });
  }
  if (["/leaderboard", "/leaderboard/leetcode", "/leaderboard/daily-activity", "/groups/1/leaderboard"].includes(pathname)) {
    const page = Number(searchParams.get("page") ?? 1);
    const limit = Number(searchParams.get("limit") ?? 20);
    const requestedPlatform = searchParams.get("platform")?.toLowerCase();
    const platform = pathname.endsWith("/leetcode") ? "leetcode"
      : ["leetcode", "codeforces", "codechef"].includes(requestedPlatform) ? requestedPlatform : null;
    const data = rows.slice((page - 1) * limit, page * limit).map((row) => ({
      ...row, scoreType: platform ?? row.scoreType,
    }));
    return send({ data, page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit), nextCursor: page * limit < rows.length ? "fixture-next" : null });
  }
  return send({ message: "Not available in the frontend fixture" }, 404);
}).listen(port, "127.0.0.1", () => console.log(`Phase 5 fixture listening on http://localhost:${port}`));
