import { Counter } from "prom-client";
import prisma from "../config/db.js";
import { recordJobRun } from "../jobs/jobRun.js";
import { cancelRemindersForCancelledContests, generateReminders } from "../notifications/reminders.js";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import { defaultSources, type ContestSource } from "./sources.js";

const syncs = new Counter({ name: "upsprint_contest_sync_total", help: "Contest source fetches", labelNames: ["platform", "outcome"] as const, registers: [registry] });

export type ContestSyncResult = { created: number; rescheduled: number; cancelled: number; failed: string[] };

async function syncSource(source: ContestSource, now: Date, result: ContestSyncResult) {
  const contests = await source.fetch();
  const known = new Map((await prisma.contest.findMany({ where: { platform: source.platform, startsAt: { gt: new Date(now.getTime() - 86_400_000) } } }))
    .map((contest) => [contest.externalId, contest]));
  for (const contest of contests) {
    const before = known.get(contest.externalId);
    await prisma.contest.upsert({
      where: { platform_externalId: { platform: contest.platform, externalId: contest.externalId } },
      create: { ...contest }, update: { name: contest.name, startsAt: contest.startsAt, durationSeconds: contest.durationSeconds, url: contest.url, status: "UPCOMING", syncedAt: now },
    });
    if (!before) result.created++; else if (before.startsAt.getTime() !== contest.startsAt.getTime()) result.rescheduled++;
  }
  // These platforms always have something scheduled, so an empty list means a bad answer, not that all was cancelled.
  if (!source.complete || !contests.length) return;
  result.cancelled += (await prisma.contest.updateMany({
    where: { platform: source.platform, status: "UPCOMING", startsAt: { gt: now }, externalId: { notIn: contests.map((contest) => contest.externalId) } },
    data: { status: "CANCELLED", syncedAt: now },
  })).count;
}

/**
 * Pull upcoming contests into the Contest table. A failing source is skipped and never
 * cancels what we already know, so a platform outage cannot wipe the calendar.
 */
export async function syncContests(sources: ContestSource[] = defaultSources(), now = new Date()): Promise<ContestSyncResult> {
  const result: ContestSyncResult = { created: 0, rescheduled: 0, cancelled: 0, failed: [] };
  for (const source of sources) {
    try {
      await syncSource(source, now, result);
      syncs.inc({ platform: source.platform, outcome: "ok" });
    } catch (error) {
      syncs.inc({ platform: source.platform, outcome: "failed" });
      logger.warn("Contest source failed", { platform: source.platform, error });
      result.failed.push(source.platform);
    }
  }
  await cancelRemindersForCancelledContests();
  await generateReminders({ now });
  return result;
}

export const runContestSync = () => recordJobRun("contest-sync", () => syncContests(), (r) =>
  `${r.created} new, ${r.rescheduled} rescheduled, ${r.cancelled} cancelled${r.failed.length ? `, failed: ${r.failed.join(", ")}` : ""}`);
