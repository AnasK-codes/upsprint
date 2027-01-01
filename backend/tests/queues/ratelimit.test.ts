import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import express from "express";
import request from "supertest";
import { flushRedis, redisUrl } from "./helpers.js";

// Two separate module instances stand in for two API replicas. With the Redis
// store they must share one counter; the in-memory store would give each its own.
async function replica() {
  vi.resetModules();
  const mod = await import("../../src/middleware/rateLimit.middleware.js");
  const a = express();
  a.use(mod.apiLimiter);
  a.get("/x", (_req, res) => res.json({ ok: true }));
  return { app: a, close: mod.closeRateLimitRedis };
}

beforeAll(flushRedis);
afterAll(() => vi.unstubAllEnvs());

describe("Redis-backed API rate limiting", () => {
  it("shares the 300 req/min budget across replicas", async () => {
    vi.stubEnv("REDIS_URL", redisUrl());
    const r1 = await replica();
    const r2 = await replica();

    for (let i = 0; i < 200; i++) expect((await request(r1.app).get("/x")).status).toBe(200);
    for (let i = 0; i < 100; i++) expect((await request(r2.app).get("/x")).status).toBe(200);
    // 300 used in total across both replicas: the next one is refused on either.
    expect((await request(r2.app).get("/x")).status).toBe(429);
    expect((await request(r1.app).get("/x")).status).toBe(429);

    await Promise.all([r1.close(), r2.close()]);
  });

  it("does not hold requests up after the Redis connection is lost", async () => {
    await flushRedis();
    let paused = false;
    const sockets = new Set<Socket>();
    const target = new URL(redisUrl());
    const proxy = createServer((socket) => {
      sockets.add(socket);
      if (paused) return; // accepts the connection but never answers, like a proxy whose Redis is gone
      const upstream = connect(Number(target.port), target.hostname);
      socket.on("error", () => upstream.destroy()).on("close", () => upstream.destroy());
      upstream.on("error", () => socket.destroy());
      socket.pipe(upstream).pipe(socket);
    });
    await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
    vi.stubEnv("REDIS_URL", `redis://127.0.0.1:${(proxy.address() as AddressInfo).port}`);
    const r = await replica();
    expect((await request(r.app).get("/x")).status).toBe(200);
    paused = true;
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    const started = Date.now();
    expect((await request(r.app).get("/x")).status).toBe(200);
    expect(Date.now() - started).toBeLessThan(1_000);
    for (const socket of sockets) socket.destroy();
    proxy.close();
    await r.close();
  });

  it("lets requests through when Redis is unreachable", async () => {
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1");
    vi.resetModules();
    const mod = await import("../../src/middleware/rateLimit.middleware.js");
    for (const limiter of [mod.apiLimiter, mod.authLimiter, mod.ownershipLimiter, mod.handleCheckLimiter]) {
      const a = express();
      a.use(limiter);
      a.get("/x", (_req, res) => res.json({ ok: true }));
      expect((await request(a).get("/x")).status).toBe(200);
    }
    await mod.closeRateLimitRedis();
  });

  it("falls back to the in-memory store without REDIS_URL", async () => {
    vi.stubEnv("REDIS_URL", "");
    const r = await replica();
    for (let i = 0; i < 300; i++) await request(r.app).get("/x");
    expect((await request(r.app).get("/x")).status).toBe(429);
  });
});
