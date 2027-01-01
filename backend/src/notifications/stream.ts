import { Redis } from "ioredis";
import type { Response } from "express";
import prisma from "../config/db.js";
import type { AuthRequest } from "../middleware/auth.middleware.js";
import { readSession } from "../services/session.service.js";
import logger from "../utils/logger.js";

const CHANNEL_PREFIX = "notifications:user:";
export const userChannel = (userId: number) => `${CHANNEL_PREFIX}${userId}`;

type Listener = { refresh: () => void; close: () => void };
const listeners = new Map<number, Set<Listener>>();
let subscriber: Redis | undefined;

/** One Redis connection serves every open stream. It reconnects and resubscribes by itself. */
function subscribe() {
  if (subscriber || !process.env.REDIS_URL) return;
  subscriber = new Redis(process.env.REDIS_URL, { connectTimeout: 10_000, maxRetriesPerRequest: null });
  subscriber.on("error", (error) => logger.warn("Notification subscriber error", { error: error.message }));
  subscriber.on("pmessage", (_pattern, channel) => {
    for (const listener of listeners.get(Number(channel.slice(CHANNEL_PREFIX.length))) ?? []) listener.refresh();
  });
  subscriber.psubscribe(`${CHANNEL_PREFIX}*`).catch((error) => logger.warn("Notification stream subscribe failed", { error }));
}

export const unreadCount = (userId: number) => prisma.notification.count({ where: { userId, readAt: null } });

/** Server-sent events: the unread count now, and again whenever something new arrives. Clients also poll. */
export async function notificationStream(req: AuthRequest, res: Response) {
  const userId = req.userId!;
  const token: string = req.cookies?.token ?? "";
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();

  let closed = false;
  const listener: Listener = {
    refresh: () => {
      unreadCount(userId)
        .then((unread) => { if (!closed) res.write(`event: unread\ndata: ${JSON.stringify({ unread })}\n\n`); })
        .catch(() => undefined);
    },
    close: () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      const own = listeners.get(userId);
      own?.delete(listener);
      if (!own?.size) listeners.delete(userId);
      res.end();
    },
  };
  const heartbeat = setInterval(() => {
    // Signing out or resetting the password must also end streams that are already open.
    readSession(token).then((session) => {
      if (closed) return;
      if (session) res.write(": keep-alive\n\n"); else listener.close();
    }, () => undefined);
  }, 25_000);
  heartbeat.unref();

  listeners.set(userId, (listeners.get(userId) ?? new Set()).add(listener));
  res.on("close", listener.close);
  subscribe();
  listener.refresh();
}

export function closeNotificationStreams() {
  for (const own of [...listeners.values()]) for (const listener of [...own]) listener.close();
  subscriber?.disconnect();
  subscriber = undefined;
}
