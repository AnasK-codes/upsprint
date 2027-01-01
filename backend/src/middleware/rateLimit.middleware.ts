import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";
import type { AuthRequest } from "./auth.middleware.js";
import { RedisStore } from "rate-limit-redis";
import { Redis } from "ioredis";
import { clientIp } from "../utils/clientIp.js";
import logger from "../utils/logger.js";

let client: Redis | null = null;
let everReady = false;

/**
 * With REDIS_URL set, limiter counters live in Redis so limits hold across API
 * replicas. Without it (local dev, tests) each limiter uses its in-memory store.
 * If Redis fails at request time the limiter fails open (passOnStoreError)
 * rather than turning a Redis outage into an API outage.
 */
function store(prefix: string): RedisStore | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  if (!client) {
    client = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 2_000, commandTimeout: 2_000 });
    client.on("ready", () => { everReady = true; });
    client.on("error", (err: Error) => logger.warn("Rate limit Redis error", { error: err.message }));
  }
  const c = client;
  return new RedisStore({
    prefix: `upsprint:rl:${prefix}:`,
    sendCommand: async (...args: string[]) => {
      // Commands queue while the first connection opens. Once an established one is lost, fail at once:
      // queueing made every request wait for the command timeout during a Redis outage.
      if (everReady && c.status !== "ready") throw new Error("Rate limit Redis is not connected");
      return c.call(args[0], ...args.slice(1)) as Promise<any>;
    },
  });
}

export async function closeRateLimitRedis(): Promise<void> {
  const c = client;
  client = null;
  if (c) await c.quit().catch(() => c.disconnect());
}

/** One budget per visitor; an IPv6 visitor is their whole /56, as they can pick any address in it. */
const byClient = (req: Request) => ipKeyGenerator(clientIp(req));

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  // Campus networks put many people behind one address, and a single page makes several calls.
  max: 300,
  keyGenerator: byClient,
  message: { message: "Too many requests from this IP, please try again later" },
  skip: () => process.env.BENCH_DISABLE_RATE_LIMIT === "true",
  store: store("api"),
  passOnStoreError: true,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  // Only failures count, so a classroom signing in together is not locked out.
  skipSuccessfulRequests: true,
  keyGenerator: byClient,
  message: { message: "Too many login/register attempts, please try again later" },
  store: store("auth"),
  passOnStoreError: true,
});

export const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: byClient,
  message: { message: "Too many login/register attempts, please try again later" },
  store: store("register"),
  passOnStoreError: true,
});

export const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 10,
  message: { message: "Too many password reset attempts, please try again later" },
  keyGenerator: byClient,
  store: store("password-reset"),
  passOnStoreError: true,
});

/** Stops one inbox being flooded from many addresses. Mount after body validation. */
export const resetEmailLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: 3,
  keyGenerator: (req) => String(req.body.email).toLowerCase(),
  message: { message: "Too many reset emails requested. Try again in an hour." },
  store: store("reset-email"),
  passOnStoreError: true,
});

export const snapshotLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  message: { message: "Too many snapshot requests, please wait a moment" },
  keyGenerator: byClient,
  store: store("snapshot"),
  passOnStoreError: true,
});

export const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: { message: "Too many requests, please try again later" },
  keyGenerator: byClient,
  store: store("strict"),
  passOnStoreError: true,
});


export const ownershipLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 12,
  keyGenerator: (req: AuthRequest) => String(req.userId),
  message: { message: "Too many verification attempts. Try again in a few minutes." },
  store: store("ownership"),
  passOnStoreError: true,
});

export const handleCheckLimiter = rateLimit({
  windowMs: 60_000,
  max: 12,
  keyGenerator: (req: AuthRequest) => String(req.userId),
  message: { message: "Too many handle checks. Try again in a minute." },
  store: store("handle-check"),
  passOnStoreError: true,
});
