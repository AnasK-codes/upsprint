import prisma from "../config/db.js";
import { LeaderboardService } from "../leaderboard/service.js";
import { getProgress } from "../services/progress.js";
import { getPreferences } from "../notifications/preferences.js";

const DAY_MS = 86_400_000;

export type RankSnapshot = { global: number | null; batch: number | null; groups: Record<string, { name: string; rank: number | null }> };
export type DigestData = {
  user: { id: number; name: string | null; timezone: string };
  weekStart: string;
  /** The user's local date the figures are measured to. */
  asOf: string;
  solved: { thisWeek: number | null; lastWeek: number | null };
  streak: { current: number; longest: number };
  ranks: RankSnapshot;
  /** Null for the first digest, which has nothing to compare with. */
  rankMoves: null | Array<{ board: string; before: number; after: number; of?: number }>;
  ratingChanges: Array<{ platform: string; contest: string; oldRating: number | null; newRating: number | null }>;
  contests: Array<{ platform: string; name: string; startsAt: string; url: string }>;
  focusTopic: { tag: string; solved: number } | null;
};

const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const dayIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Problems solved in two consecutive weeks, from the last known daily total on or before each boundary. */
async function solvedWeeks(userId: number, asOf: string) {
  const rows = await prisma.$queryRaw<Array<{ id: number; s0: number | null; s7: number | null; s14: number | null }>>`
    SELECT a.id,
      (SELECT s."problemsSolved" FROM "DailyStat" s WHERE s."linkedAccountId" = a.id AND s.date <= ${asOf}::date AND s."problemsSolved" IS NOT NULL ORDER BY s.date DESC LIMIT 1) AS s0,
      (SELECT s."problemsSolved" FROM "DailyStat" s WHERE s."linkedAccountId" = a.id AND s.date <= (${asOf}::date - 7) AND s."problemsSolved" IS NOT NULL ORDER BY s.date DESC LIMIT 1) AS s7,
      (SELECT s."problemsSolved" FROM "DailyStat" s WHERE s."linkedAccountId" = a.id AND s.date <= (${asOf}::date - 14) AND s."problemsSolved" IS NOT NULL ORDER BY s.date DESC LIMIT 1) AS s14
    FROM "LinkedAccount" a WHERE a."userId" = ${userId} AND a."archivedAt" IS NULL`;
  const span = (hi: "s0" | "s7", lo: "s7" | "s14") => {
    const usable = rows.filter((row) => row[hi] !== null && row[lo] !== null);
    return usable.length ? usable.reduce((total, row) => total + Math.max(0, row[hi]! - row[lo]!), 0) : null;
  };
  return { thisWeek: span("s0", "s7"), lastWeek: span("s7", "s14") };
}

async function currentRanks(userId: number, batch: string | null): Promise<RankSnapshot> {
  const memberships = await prisma.groupMember.findMany({ where: { userId }, select: { group: { select: { id: true, name: true } } } });
  const [global, inBatch, groups] = await Promise.all([
    LeaderboardService.getRank({ kind: "global" }, userId),
    batch ? LeaderboardService.getRank({ kind: "global", batch }, userId) : null,
    Promise.all(memberships.map(async ({ group }) => [String(group.id), { name: group.name, rank: (await LeaderboardService.getRank({ kind: "group", groupId: group.id, metric: "score" }, userId))?.rank ?? null }] as const)),
  ]);
  return { global: global?.rank ?? null, batch: inBatch?.rank ?? null, groups: Object.fromEntries(groups) };
}

export function compareRanks(before: RankSnapshot, after: RankSnapshot) {
  const moves: NonNullable<DigestData["rankMoves"]> = [];
  const add = (board: string, a: number | null, b: number | null) => { if (a !== null && b !== null && a !== b) moves.push({ board, before: a, after: b }); };
  add("Global", before.global, after.global);
  add("Your batch", before.batch, after.batch);
  for (const [id, group] of Object.entries(after.groups)) if (before.groups[id]) add(group.name, before.groups[id].rank, group.rank);
  return moves;
}

/** The most recent digest before this week, whose rank snapshot is the baseline. */
async function previousRanks(userId: number, weekStart: string): Promise<RankSnapshot | null> {
  const row = await prisma.weeklyDigest.findFirst({
    where: { userId, weekStart: { lt: asDate(weekStart) }, status: "SENT" },
    orderBy: { weekStart: "desc" }, select: { payload: true },
  });
  return (row?.payload as { ranks?: RankSnapshot } | null)?.ranks ?? null;
}

/** Everything the digest says, read from the same tables as the dashboard. Null if the user is missing or has nothing linked. */
export async function buildDigest(userId: number, weekStart: string, now = new Date()): Promise<DigestData | null> {
  const progress = await getProgress(userId, "30d", true);
  if (!progress || !progress.platforms.length) return null;

  const [solved, ranks, previous, prefs, accounts] = await Promise.all([
    solvedWeeks(userId, progress.today),
    currentRanks(userId, progress.user.batch),
    previousRanks(userId, weekStart),
    getPreferences(userId),
    prisma.linkedAccount.findMany({ where: { userId, archivedAt: null, verifiedAt: { not: null } }, select: { platform: true } }),
  ]);

  const platforms = [...new Set([...accounts.map((a) => a.platform), ...prefs.followedPlatforms])];
  const contests = await prisma.contest.findMany({
    where: { status: "UPCOMING", platform: { in: platforms }, startsAt: { gte: now, lt: new Date(now.getTime() + 7 * DAY_MS) } },
    orderBy: { startsAt: "asc" }, take: 5, select: { platform: true, name: true, startsAt: true, url: true },
  });

  const since = dayIso(asDate(progress.today).getTime() - 6 * DAY_MS);
  const ratingChanges = Object.entries(progress.ratings).flatMap(([platform, rating]) =>
    (rating.contests as Array<{ date: string; name: string; oldRating: number | null; newRating: number | null }>)
      .filter((contest) => contest.date >= since && contest.newRating !== null && contest.newRating !== contest.oldRating)
      .map((contest) => ({ platform, contest: contest.name, oldRating: contest.oldRating, newRating: contest.newRating })));

  const focus = progress.topics.leastPracticed[0];
  return {
    user: { id: userId, name: progress.user.name, timezone: progress.timezone },
    weekStart, asOf: progress.today, solved,
    streak: progress.streaks.combined,
    ranks, rankMoves: previous ? compareRanks(previous, ranks) : null,
    ratingChanges,
    contests: contests.map((c) => ({ platform: c.platform, name: c.name, startsAt: c.startsAt.toISOString(), url: c.url })),
    focusTopic: focus ? { tag: focus.tag, solved: focus.solved } : null,
  };
}
