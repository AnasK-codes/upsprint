import http from "node:http";
import https from "node:https";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const percentile = (sorted, quantile) => Math.round(sorted[Math.ceil(sorted.length * quantile) - 1] * 100) / 100;

export async function measureSse({ baseUrl, levels, requestConcurrency, holdMs, p95BudgetMs }) {
  const base = new URL(baseUrl);
  const transport = base.protocol === "https:" ? https : http;
  const agent = new transport.Agent({ keepAlive: true, maxSockets: requestConcurrency });
  const readUrl = new URL("/leaderboard?page=1&limit=20", base);
  const streamUrl = new URL("/leaderboard/stream?family=global", base);
  const stages = [];
  async function openStream(requests, onClose) {
    return new Promise((resolve, reject) => {
      const request = transport.get(streamUrl, { agent: false, timeout: 5_000 }, (response) => {
        if (response.statusCode !== 200 || !response.headers["content-type"]?.includes("text/event-stream")) {
          response.resume();
          reject(new Error(`SSE handshake returned ${response.statusCode}`));
          return;
        }
        let start = "";
        response.on("error", reject);
        function checkReady(chunk) {
          start += chunk.toString();
          if (!start.includes("event: ready")) return;
          response.off("data", checkReady);
          response.resume();
          request.setTimeout(0);
          response.once("close", onClose);
          resolve();
        }
        response.on("data", checkReady);
      });
      request.once("timeout", () => request.destroy(new Error("SSE handshake timed out")));
      request.on("error", reject);
      requests.push(request);
    });
  }

  async function readBoard(latencies) {
    const started = performance.now();
    return new Promise((resolve) => {
      const request = transport.get(readUrl, { agent, timeout: 5_000 }, (response) => {
        response.resume();
        response.on("error", () => resolve(false));
        response.once("end", () => {
          if (response.statusCode === 200) latencies.push(performance.now() - started);
          resolve(response.statusCode === 200);
        });
      });
      request.once("timeout", () => request.destroy());
      request.on("error", () => resolve(false));
    });
  }

  try {
    await Promise.all(Array.from({ length: requestConcurrency }, () => readBoard([])));
    for (const streams of levels) {
      const opened = [];
      let lost = 0;
      let failures = 0;
      const latencies = [];
      try {
        for (let pending = streams; pending > 0; pending -= 50) {
          await Promise.all(Array.from({ length: Math.min(50, pending) },
            () => openStream(opened, () => { lost++; })));
        }
        const started = performance.now();
        await Promise.all(Array.from({ length: requestConcurrency }, async () => {
          while (performance.now() - started < holdMs) {
            if (!await readBoard(latencies)) {
              failures++;
              await delay(50);
            }
          }
        }));
        const requestsPerSecond = Math.round(latencies.length / ((performance.now() - started) / 1000));
        const p95Ms = latencies.length ? percentile(latencies.sort((a, b) => a - b), 0.95) : null;
        stages.push({ streams, lost, successfulReads: latencies.length, failures, requestsPerSecond, p95Ms,
          withinBudget: lost === 0 && failures === 0 && p95Ms !== null && p95Ms <= p95BudgetMs });
      } finally {
        for (const request of opened) request.destroy();
      }
    }
  } finally {
    agent.destroy();
  }
  return { holdMs, requestConcurrency, p95BudgetMs, stages,
    largestPassingLevel: Math.max(0, ...stages.filter((s) => s.withinBudget).map((s) => s.streams)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baseUrl = process.argv[2] ?? "http://localhost:4000";
  const levels = (process.argv[3] ?? "0,100,250,500").split(",").map(Number);
  const holdMs = Number(process.env.SSE_HOLD_MS ?? 20_000);
  const p95BudgetMs = Number(process.env.SSE_P95_BUDGET_MS ?? 100);
  const requestConcurrency = Number(process.env.SSE_READ_CONCURRENCY ?? 4);
  if (!levels.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      ![holdMs, p95BudgetMs, requestConcurrency].every((n) => Number.isSafeInteger(n) && n > 0)) {
    throw new Error("Expected nonnegative stream counts and positive read settings");
  }
  const result = await measureSse({ baseUrl, levels, holdMs, p95BudgetMs, requestConcurrency });
  console.log(JSON.stringify(result, null, 2));
  if (result.stages.some((stage) => !stage.withinBudget)) process.exitCode = 1;
}
