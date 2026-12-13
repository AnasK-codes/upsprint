import prisma from "../config/db.js";
import { eligibleAccount } from "../leaderboard/eligibility.js";
import logger from "../utils/logger.js";

const interval = 5 * 60_000;
const maxAge = 30 * 60_000;
type Counts = { users: bigint; linkedAccounts: bigint; problemsTracked: bigint; activeStreaks: bigint };

export async function collectPublicStats() {
  const [counts] = await prisma.$queryRaw<Counts[]>`
    WITH eligible AS MATERIALIZED (
      SELECT a.id, a."userId"
      FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId"
      WHERE ${eligibleAccount("a")} AND u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
    ), accounts AS (
      SELECT count(DISTINCT e."userId") AS users, count(*) AS "linkedAccounts",
        coalesce(sum(greatest(ps."problemsSolved", 0)), 0)::bigint AS "problemsTracked"
      FROM eligible e
      LEFT JOIN "PlatformStatsCurrent" ps ON ps."linkedAccountId" = e.id
    )
    SELECT accounts.*, (
      SELECT count(*) FROM "User" u
      WHERE "combinedStreak" > 0
        AND "combinedLastActivityDate"::date >= (CURRENT_TIMESTAMP AT TIME ZONE u.timezone)::date - 1
        AND EXISTS (SELECT 1 FROM eligible e WHERE e."userId" = u.id)
    ) AS "activeStreaks"
    FROM accounts
  `;
  return {
    users: Number(counts.users),
    linkedAccounts: Number(counts.linkedAccounts),
    problemsTracked: Number(counts.problemsTracked),
    activeStreaks: Number(counts.activeStreaks),
  };
}

let snapshot: { counts: Awaited<ReturnType<typeof collectPublicStats>>; updatedAt: number } | undefined;
let pending: Promise<void> | undefined;

export function getPublicStats() {
  return snapshot && Date.now() - snapshot.updatedAt < maxAge ? snapshot.counts : undefined;
}

export function refreshPublicStats() {
  pending ??= collectPublicStats().then((counts) => {
    snapshot = { counts, updatedAt: Date.now() };
  }).finally(() => { pending = undefined; });
  return pending;
}

export function startPublicStatsRefresh() {
  const run = () => void refreshPublicStats().catch((error: unknown) =>
    logger.warn("Public stats refresh failed", { error }));
  run();
  const timer = setInterval(run, interval);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await pending?.catch(() => undefined);
  };
}
