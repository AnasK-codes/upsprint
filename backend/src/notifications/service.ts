import { Prisma } from "@prisma/client";
import { Counter } from "prom-client";
import prisma from "../config/db.js";
import { getConnectedRedis } from "../config/redis.js";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import { userChannel } from "./stream.js";
import { emailConfigured, renderEmail, sendEmail } from "./email.js";
import { getPreferences, inQuietHours, typeEnabled, type NotificationType } from "./preferences.js";

const created = new Counter({ name: "upsprint_notifications_total", help: "Notifications by type and outcome", labelNames: ["type", "outcome"] as const, registers: [registry] });

/** More than this many non-reminder notifications in an hour collapse into one roll-up. */
export const HOURLY_LIMIT = Number(process.env.NOTIFICATION_HOURLY_LIMIT) || 6;

export type NewNotification = { type: NotificationType; title: string; body: string; url?: string; dedupeKey: string; data?: Prisma.InputJsonValue; /** Set false when a richer email is sent separately. */ email?: boolean };

/** Tells every open stream of this user that the unread count changed. */
export async function announce(userId: number) {
  if (!process.env.REDIS_URL) return;
  try { await (await getConnectedRedis()).publish(userChannel(userId), "new"); } catch (error) { logger.warn("Notification publish failed", { userId, error }); }
}

/**
 * Create a notification, once. Honors the user's preferences, rolls up bursts and queues
 * email for the dispatcher. Returns the outcome so callers and tests can see what happened.
 */
export async function notify(userId: number, input: NewNotification, now = new Date()) {
  const prefs = await getPreferences(userId);
  if (!typeEnabled(prefs, input.type)) { created.inc({ type: input.type, outcome: "disabled" }); return "disabled" as const; }
  if (!prefs.inApp && !prefs.email) { created.inc({ type: input.type, outcome: "disabled" }); return "disabled" as const; }

  // Reminders are something the user asked for, so they are never rolled up.
  if (input.type !== "contest.reminder") {
    if (await prisma.notification.findUnique({ where: { userId_dedupeKey: { userId, dedupeKey: input.dedupeKey } }, select: { id: true } })) {
      created.inc({ type: input.type, outcome: "duplicate" });
      return "duplicate" as const;
    }
    const recent = await prisma.notification.count({
      where: { userId, type: { not: "contest.reminder" }, createdAt: { gte: new Date(now.getTime() - 3_600_000) }, NOT: { dedupeKey: { startsWith: "rollup:" } } },
    });
    if (recent >= HOURLY_LIMIT) {
      const bucket = now.toISOString().slice(0, 13);
      await prisma.$executeRaw`
        INSERT INTO "Notification" ("userId", type, title, body, data, "dedupeKey", "readAt", "createdAt")
        VALUES (${userId}, ${input.type}, 'More updates', '1 more update this hour', ${JSON.stringify({ count: 1 })}::jsonb, ${`rollup:${bucket}`}, ${prefs.inApp ? null : now}, ${now})
        ON CONFLICT ("userId", "dedupeKey") DO UPDATE SET
          data = jsonb_set("Notification".data, '{count}', to_jsonb(COALESCE(("Notification".data->>'count')::int, 1) + 1)),
          body = (COALESCE(("Notification".data->>'count')::int, 1) + 1) || ' more updates this hour', "readAt" = EXCLUDED."readAt"`;
      created.inc({ type: input.type, outcome: "rolled-up" });
      if (prefs.inApp) await announce(userId);
      return "rolled-up" as const;
    }
  }

  const rows = await prisma.$queryRaw<Array<{ id: number }>>`
    INSERT INTO "Notification" ("userId", type, title, body, url, data, "dedupeKey", "readAt", "emailPending", "createdAt")
    VALUES (${userId}, ${input.type}, ${input.title}, ${input.body}, ${input.url ?? null}, ${JSON.stringify(input.data ?? {})}::jsonb, ${input.dedupeKey},
      ${prefs.inApp ? null : now}, ${prefs.email && input.email !== false}, ${now})
    ON CONFLICT ("userId", "dedupeKey") DO NOTHING RETURNING id`;
  if (!rows.length) { created.inc({ type: input.type, outcome: "duplicate" }); return "duplicate" as const; }
  created.inc({ type: input.type, outcome: "created" });
  if (prefs.inApp) await announce(userId);
  return "created" as const;
}

/** Send queued emails that are not inside the user's quiet hours. Failed sends stay queued for a day. */
export async function dispatchEmails(now = new Date(), limit = 100) {
  if (!emailConfigured()) return { sent: 0, held: 0, failed: 0 };
  // Read on past emails held for quiet hours, or a page full of them would block everyone behind it.
  const page = (after: number) => prisma.notification.findMany({
    where: { id: { gt: after }, emailPending: true, createdAt: { gte: new Date(now.getTime() - 86_400_000) } },
    orderBy: { id: "asc" }, take: limit,
    include: { user: { select: { email: true, timezone: true, notificationPreference: { select: { quietStart: true, quietEnd: true, email: true } } } } },
  });
  let sent = 0, held = 0, failed = 0;
  let rows = await page(0);
  while (rows.length) {
    for (const row of rows) {
      const pref = row.user.notificationPreference;
      if (!pref?.email) { await prisma.notification.update({ where: { id: row.id }, data: { emailPending: false } }); continue; }
      if (inQuietHours(now, row.user.timezone, pref.quietStart, pref.quietEnd)) { held++; continue; }
      try {
        await sendEmail(row.user.email, renderEmail(row), `notification-${row.id}`);
        await prisma.notification.update({ where: { id: row.id }, data: { emailPending: false, emailSentAt: now } });
        sent++;
      } catch (error) {
        failed++;
        logger.warn("Notification email failed", { id: row.id, error });
      }
    }
    // `limit` bounds the emails attempted per run, not the rows looked at.
    rows = rows.length === limit && sent + failed < limit ? await page(rows[rows.length - 1].id) : [];
  }
  return { sent, held, failed };
}
