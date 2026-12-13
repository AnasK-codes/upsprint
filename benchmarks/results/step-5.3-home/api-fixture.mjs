import { createServer } from "node:http";

const rows = ["Maya Rao", "Alex Park", "Ravi Shah", "Nina Chen", "Sam Patel"].map((name, i) => ({
  id: i + 1, userId: i + 1, position: i + 1, rank: i + 1, score: 800 - i * 27, scoreType: "normalized",
  user: { id: i + 1, name, avatarUrl: null, batch: "2026", branch: "CSE" },
}));

createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://127.0.0.1");
  res.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:4353");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (pathname === "/leaderboard/ping") return res.end('{"pong":true}');
  if (pathname === "/leaderboard/top/5") return res.end(JSON.stringify(rows));
  if (pathname === "/college-interest" && req.method === "POST") {
    res.statusCode = 202;
    return res.end('{"message":"Interest submitted"}');
  }
  if (pathname === "/stats/public") return res.end('{"users":1000,"linkedAccounts":1800,"problemsTracked":240000,"activeStreaks":320}');
  if (pathname === "/users/me") { res.statusCode = 401; return res.end('{"message":"Unauthorized"}'); }
  res.statusCode = 404;
  return res.end('{}');
}).listen(4354, "127.0.0.1");
