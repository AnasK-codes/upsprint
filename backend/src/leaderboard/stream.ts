import type { Request, Response } from "express";
import { Redis } from "ioredis";
import jwt from "jsonwebtoken";
import { Gauge } from "prom-client";
import prisma from "../config/db.js";
import { getConnectedRedis } from "../config/redis.js";
import { registry } from "../utils/metrics.js";
import logger from "../utils/logger.js";
import { EVENT_CHANNEL, EVENT_STREAM, type BoardEvent } from "./events.js";

type Envelope = { id: string; event: BoardEvent };
type Listener = { deliver: (message: Envelope) => void; reset: () => void; close: () => void };
const listeners = new Map<string, Set<Listener>>();
const connections = new Set<Listener>();
let subscriber: Redis | undefined;
let subscribed: Promise<unknown> | undefined;
const connectionMetric = new Gauge({
  name: "upsprint_leaderboard_sse_connections",
  help: "Active leaderboard SSE connections on this API replica",
  registers: [registry],
});

function notify(message: Envelope) {
  const targets = listeners.get(message.event.family);
  if (!targets) return;
  for (const listener of targets) listener.deliver(message);
}

async function subscribe() {
  if (!subscriber) {
    subscriber = new Redis(process.env.REDIS_URL!, {
      lazyConnect: true, connectTimeout: 2_000, commandTimeout: 2_500, maxRetriesPerRequest: 1,
    });
    subscriber.on("error", (error) => logger.warn("Leaderboard SSE subscriber error", { error: error.message }));
    let seenReady = false;
    subscriber.on("ready", () => {
      if (seenReady) for (const listener of connections) listener.reset();
      seenReady = true;
    });
    subscriber.on("pmessage", (_pattern, _channel, raw) => {
      try {
        notify(JSON.parse(raw) as Envelope);
      } catch (error) {
        logger.warn("Invalid leaderboard message", { error });
      }
    });
    const connection = subscriber;
    subscribed = connection.psubscribe(`${EVENT_CHANNEL}*`).catch((error) => {
      connection.disconnect();
      if (subscriber === connection) {
        subscriber = undefined;
        subscribed = undefined;
      }
      throw error;
    });
  }
  await subscribed;
}

function compare(a: string, b: string) {
  const [at, as] = a.split("-").map(BigInt);
  const [bt, bs] = b.split("-").map(BigInt);
  return at === bt ? (as === bs ? 0 : as > bs ? 1 : -1) : at > bt ? 1 : -1;
}

function credentials(req: Request) {
  try {
    const claims = jwt.verify(req.cookies?.token ?? "", process.env.JWT_SECRET!);
    if (typeof claims !== "string" && typeof claims.userId === "number") {
      return { userId: claims.userId, expires: (claims.exp ?? 0) * 1000 };
    }
  } catch {
    // Public board streams do not need a signed-in user.
  }
  return null;
}

async function canReadGroup(userId: number, groupId: number) {
  return Boolean(await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId, groupId } }, select: { id: true },
  }));
}

const MAX_REPLAY = 500;
const idPattern = /^\d{1,16}-\d{1,16}$/;

export async function leaderboardStream(req: Request, res: Response) {
  res.set("Cache-Control", "private, no-store");
  const requested = (req.query.family ?? "global") as string;
  const group = typeof requested === "string" ? /^group:([1-9]\d{0,9})$/.exec(requested) : null;
  const groupId = group ? Number(group[1]) : 0;
  const accounts = req.query.accounts === "1";
  const auth = accounts || groupId ? credentials(req) : null;
  const lastId = req.get("Last-Event-ID");
  if ((lastId && !idPattern.test(lastId)) || groupId > 2147483647 ||
      (!accounts && !groupId && !["global", "platform", "streak"].includes(requested))) {
    return res.status(400).json({ message: "Invalid stream parameters" });
  }
  if ((accounts || groupId) && !auth) return res.status(401).json({ message: "Sign in to access this stream" });
  if (!process.env.REDIS_URL) return res.status(503).json({ message: "Live updates unavailable" });

  try {
    if (groupId && !await canReadGroup(auth!.userId, groupId)) {
      return res.status(403).json({ message: "You are not a member of this group" });
    }
    const redis = await getConnectedRedis();
    await subscribe();
    if (res.destroyed) return;

    const family = accounts ? `user:${auth!.userId}` : requested;
    const families = accounts ? [family] : [family, "all"];
    const scope = new Set(families);
    let replaying = Boolean(lastId);
    let cursor = lastId ?? "0-0";
    let backlog: Envelope[] = [];
    let stopped = false;
    let checking = false;

    function send(payload: string) {
      if (stopped) return;
      if (!res.write(payload)) close();
    }
    function close() {
      if (stopped) return;
      stopped = true;
      clearInterval(heartbeat);
      for (const name of families) {
        const targets = listeners.get(name);
        targets?.delete(listener);
        if (!targets?.size) listeners.delete(name);
      }
      connections.delete(listener);
      connectionMetric.dec();
      res.end();
    }
    function writeEvent({ id, event }: Envelope) {
      if (compare(id, cursor) <= 0) return;
      cursor = id;
      const safeEvent = event.family.startsWith("group:") ? { type: "refresh" } : event;
      send(`id: ${id}\nevent: ${safeEvent.type}\ndata: ${JSON.stringify(safeEvent)}\n\n`);
    }
    const listener: Listener = {
      close,
      reset: () => {
        cursor = "0-0";
        send('id:\nevent: reset\ndata: {}\n\n');
      },
      deliver: (message) => {
        if (!replaying) writeEvent(message);
        else if (backlog.length < MAX_REPLAY) backlog.push(message);
        else close();
      },
    };

    const heartbeat = setInterval(async () => {
      if (checking) return;
      checking = true;
      try {
        if ((auth && auth.expires <= Date.now()) || (groupId && !await canReadGroup(auth!.userId, groupId))) {
          send('event: end\ndata: {}\n\n');
          close();
        } else {
          send(": heartbeat\n\n");
        }
      } catch {
        close();
      } finally {
        checking = false;
      }
    }, 15_000);
    heartbeat.unref();

    res.set({ "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    for (const name of families) {
      const targets = listeners.get(name) ?? new Set<Listener>();
      targets.add(listener);
      listeners.set(name, targets);
    }
    connections.add(listener);
    connectionMetric.inc();
    res.on("close", close);
    send("retry: 3000\nevent: ready\ndata: {}\n\n");

    if (lastId) {
      try {
        const [oldest] = await redis.xrange(EVENT_STREAM, "-", "+", "COUNT", 1);
        const entries = await redis.xrange(EVENT_STREAM, `(${lastId}`, "+", "COUNT", MAX_REPLAY + 1);
        if (!oldest || compare(lastId, oldest[0]) < 0 || entries.length > MAX_REPLAY) {
          listener.reset();
        } else {
          for (const [id, fields] of entries) {
            const event = JSON.parse(fields[1]) as BoardEvent;
            if (scope.has(event.family)) writeEvent({ id, event });
          }
        }
        replaying = false;
        for (const message of backlog) writeEvent(message);
        backlog = [];
      } catch {
        close();
      }
    }
  } catch (error) {
    logger.warn("Leaderboard stream setup failed", { error });
    if (!res.headersSent) return res.status(503).json({ message: "Live updates unavailable" });
    res.end();
  }
}

export function closeLeaderboardStreams() {
  for (const listener of connections) listener.close();
  subscriber?.disconnect();
  subscriber = undefined;
  subscribed = undefined;
}
