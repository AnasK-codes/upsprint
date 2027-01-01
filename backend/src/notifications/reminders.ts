import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import logger from "../utils/logger.js";
import { notify } from "./service.js";

const HORIZON_DAYS = 14;

/**
 * Create or move pending reminders. One row per user, contest and lead time, so running this
 * again, or after a contest moves, updates remindAt in place instead of adding a duplicate.
 * A user gets reminders for platforms they follow and for platforms they have verified.
 */
export async function generateReminders(options: { userId?: number; now?: Date } = {}) {
  const now = options.now ?? new Date();
  const scope = options.userId === undefined ? Prisma.empty : Prisma.sql`AND u.id = ${options.userId}`;
  return prisma.$executeRaw`
    INSERT INTO "ContestReminder" ("userId", "contestId", minutes, "remindAt")
    SELECT u.id, c.id, m.minutes, c."startsAt" - make_interval(mins => m.minutes)
    FROM "Contest" c
    CROSS JOIN "User" u
    LEFT JOIN "NotificationPreference" p ON p."userId" = u.id
    CROSS JOIN LATERAL unnest(COALESCE(p."reminderMinutes", ARRAY[60])) AS m(minutes)
    WHERE c.status = 'UPCOMING' AND c."startsAt" > ${now} AND c."startsAt" < ${new Date(now.getTime() + HORIZON_DAYS * 86_400_000)}
      AND c."startsAt" - make_interval(mins => m.minutes) > ${now}
      AND COALESCE((p.types->>'contest.reminder')::boolean, true)
      AND (COALESCE(p."inApp", true) OR COALESCE(p.email, false))
      AND (c.platform = ANY(COALESCE(p."followedPlatforms", ARRAY[]::text[])) OR EXISTS (
        SELECT 1 FROM "LinkedAccount" a WHERE a."userId" = u.id AND a.platform = c.platform AND a."verifiedAt" IS NOT NULL AND a."archivedAt" IS NULL))
      ${scope}
    ON CONFLICT ("userId", "contestId", minutes) DO UPDATE
      SET "remindAt" = EXCLUDED."remindAt", "cancelledAt" = NULL
      WHERE "ContestReminder"."sentAt" IS NULL
        AND ("ContestReminder"."remindAt" IS DISTINCT FROM EXCLUDED."remindAt" OR "ContestReminder"."cancelledAt" IS NOT NULL)`;
}

/** After a preference change: drop this user's pending reminders and rebuild them from the new settings. */
export async function syncUserReminders(userId: number, now = new Date()) {
  await prisma.contestReminder.updateMany({ where: { userId, sentAt: null, cancelledAt: null }, data: { cancelledAt: now } });
  await generateReminders({ userId, now });
}

export async function cancelRemindersForCancelledContests(now = new Date()) {
  return prisma.$executeRaw`
    UPDATE "ContestReminder" r SET "cancelledAt" = ${now}
    FROM "Contest" c WHERE r."contestId" = c.id AND c.status = 'CANCELLED' AND r."sentAt" IS NULL AND r."cancelledAt" IS NULL`;
}

const label = (minutes: number) => minutes % 1440 === 0 ? `${minutes / 1440} day${minutes === 1440 ? "" : "s"}` : minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`;

/**
 * Send due reminders. Rows are claimed with one UPDATE, so two workers never send the same
 * reminder. A reminder that is overdue for a contest that already began is cancelled, not sent.
 */
export async function dispatchReminders(now = new Date()) {
  await prisma.$executeRaw`
    UPDATE "ContestReminder" r SET "cancelledAt" = ${now}
    FROM "Contest" c WHERE r."contestId" = c.id AND r."sentAt" IS NULL AND r."cancelledAt" IS NULL AND r."remindAt" <= ${now} AND c."startsAt" <= ${now}`;
  const due = await prisma.$queryRaw<Array<{ userId: number; minutes: number; contestId: number; name: string; platform: string; startsAt: Date; url: string }>>`
    UPDATE "ContestReminder" r SET "sentAt" = ${now}
    FROM "Contest" c
    WHERE r."contestId" = c.id AND r."sentAt" IS NULL AND r."cancelledAt" IS NULL AND r."remindAt" <= ${now} AND c.status = 'UPCOMING' AND c."startsAt" > ${now}
    RETURNING r."userId", r.minutes, c.id AS "contestId", c.name, c.platform, c."startsAt", c.url`;
  const zones = new Map((await prisma.user.findMany({ where: { id: { in: [...new Set(due.map((r) => r.userId))] } }, select: { id: true, timezone: true } })).map((u) => [u.id, u.timezone]));
  let sent = 0;
  for (const reminder of due) {
    const timezone = zones.get(reminder.userId) ?? "UTC";
    const when = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(reminder.startsAt);
    try {
      await notify(reminder.userId, {
        type: "contest.reminder", title: `${reminder.name} starts in ${label(reminder.minutes)}`,
        body: `${reminder.name} on ${reminder.platform} begins ${when}.`, url: "/contests",
        dedupeKey: `contest-reminder:${reminder.contestId}:${reminder.minutes}`, data: { contestId: reminder.contestId, startsAt: reminder.startsAt.toISOString(), url: reminder.url },
      }, now);
      sent++;
    } catch (error) {
      // Release only this claim, so the next tick retries it, and carry on with the others.
      logger.warn("Contest reminder failed, will retry", { userId: reminder.userId, contestId: reminder.contestId, error });
      await prisma.contestReminder.updateMany({ where: { userId: reminder.userId, contestId: reminder.contestId, minutes: reminder.minutes }, data: { sentAt: null } });
    }
  }
  return sent;
}
