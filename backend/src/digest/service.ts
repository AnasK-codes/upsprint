import { Prisma } from "@prisma/client";
import { Counter } from "prom-client";
import prisma from "../config/db.js";
import { getQueue } from "../queues/index.js";
import { DIGEST_QUEUE } from "../queues/config.js";
import { emailConfigured, sendEmail } from "../notifications/email.js";
import { getPreferences, inQuietHours } from "../notifications/preferences.js";
import { notify } from "../notifications/service.js";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import { recordJobRun } from "../jobs/jobRun.js";
import { buildDigest } from "./build.js";
import { digestSummary, renderDigest } from "./render.js";

const outcomes = new Counter({ name: "upsprint_digests_total", help: "Weekly digests by outcome", labelNames: ["outcome"] as const, registers: [registry] });

export type DigestJob = { userId: number; weekStart: string };
export type DigestOutcome = "sent" | "skipped" | "duplicate";
/** A worker that died mid-send leaves PENDING behind; after this long another attempt may take over. */
const STALE_MS = 15 * 60_000;

/** The Monday (UTC) of the week `now` falls in, as YYYY-MM-DD. */
export function weekStartOf(now: Date) {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** How long to wait so the email lands outside the user's quiet hours (at most a day). */
export function quietDelayMs(now: Date, timezone: string, start: number | null, end: number | null) {
  for (let step = 0; step <= 48; step++) {
    const at = new Date(now.getTime() + step * 30 * 60_000);
    if (!inQuietHours(at, timezone, start, end)) return step * 30 * 60_000;
  }
  return 0;
}

/** Claim the (user, week) row. Returns false when it is already sent, skipped, or being worked on. */
async function claim(userId: number, weekStart: string, now: Date) {
  const inserted = await prisma.$executeRaw`
    INSERT INTO "WeeklyDigest" ("userId", "weekStart", status, "updatedAt") VALUES (${userId}, ${weekStart}::date, 'PENDING', ${now})
    ON CONFLICT ("userId", "weekStart") DO NOTHING`;
  if (inserted > 0) return true;
  const retaken = await prisma.$executeRaw`
    UPDATE "WeeklyDigest" SET status = 'PENDING', attempts = attempts + 1, "updatedAt" = ${now}
    WHERE "userId" = ${userId} AND "weekStart" = ${weekStart}::date
      AND (status = 'FAILED' OR (status = 'PENDING' AND "updatedAt" < ${new Date(now.getTime() - STALE_MS)}))`;
  return retaken > 0;
}

const finish = (userId: number, weekStart: string, data: Prisma.WeeklyDigestUpdateInput) =>
  prisma.weeklyDigest.update({ where: { userId_weekStart: { userId, weekStart: new Date(`${weekStart}T00:00:00Z`) } }, data });

/** Build, store and send one user's digest. Safe to call twice for the same week. */
export async function processDigestJob({ userId, weekStart }: DigestJob, now = new Date()): Promise<DigestOutcome> {
  const prefs = await getPreferences(userId);
  if (!prefs.weeklyDigest) { outcomes.inc({ outcome: "opted-out" }); return "skipped"; }
  if (!(await claim(userId, weekStart, now))) { outcomes.inc({ outcome: "duplicate" }); return "duplicate"; }

  try {
    const data = await buildDigest(userId, weekStart, now);
    if (!data) { await finish(userId, weekStart, { status: "SKIPPED", reason: "nothing linked" }); outcomes.inc({ outcome: "skipped" }); return "skipped"; }

    await notify(userId, { type: "digest", title: digestSummary(data), body: "Your weekly summary is ready.", url: "/dashboard", dedupeKey: `digest:${weekStart}`, email: false }, now);

    let emailedAt: Date | null = null;
    if (emailConfigured()) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
      await sendEmail(user.email, renderDigest(data), `digest-${userId}-${weekStart}`);
      emailedAt = now;
    }
    await finish(userId, weekStart, { status: "SENT", payload: data as unknown as Prisma.InputJsonValue, emailedAt, reason: emailedAt ? null : "email not configured; in-app only" });
    outcomes.inc({ outcome: "sent" });
    return "sent";
  } catch (error) {
    await finish(userId, weekStart, { status: "FAILED", reason: error instanceof Error ? error.message.slice(0, 200) : "unknown" }).catch(() => undefined);
    outcomes.inc({ outcome: "failed" });
    throw error;
  }
}

/** Recorded, so a worker that was down on Monday can tell whether this week was missed. */
export const runDigestFanout = () => recordJobRun("digest-fanout", () => enqueueDigests(), (r) => `${r.users} digests enqueued for ${r.weekStart}`);

/**
 * Monday job: one queue job per opted-in user. The job id embeds the week, so a second
 * scheduler replica or a retried tick adds nothing; the database row is the backstop.
 * Users are read in id-ordered pages, never all at once.
 */
export async function enqueueDigests(now = new Date(), pageSize = 500) {
  const weekStart = weekStartOf(now);
  const queue = getQueue(DIGEST_QUEUE);
  let cursor = 0, users = 0;
  for (;;) {
    const page = await prisma.notificationPreference.findMany({
      where: { weeklyDigest: true, userId: { gt: cursor } }, orderBy: { userId: "asc" }, take: pageSize,
      select: { userId: true, quietStart: true, quietEnd: true, user: { select: { timezone: true } } },
    });
    if (!page.length) break;
    cursor = page[page.length - 1].userId;
    await queue.addBulk(page.map((row) => ({
      name: "digest", data: { userId: row.userId, weekStart } satisfies DigestJob,
      opts: { jobId: `digest-${row.userId}-${weekStart}`, delay: quietDelayMs(now, row.user.timezone, row.quietStart, row.quietEnd) },
    })));
    users += page.length;
  }
  logger.info("Enqueued weekly digests", { weekStart, users });
  return { weekStart, users };
}
