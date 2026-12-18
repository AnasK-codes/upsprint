import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { LeaderboardService } from "../leaderboard/service.js";
import { GLOBAL_SCALE } from "../leaderboard/boards.js";
import { calendarDay } from "../utils/activityDays.js";
import {
  DAY_MS, DELTA_WINDOW_DAYS, asOf, change, currentStreak, dayKey, normalizeTopics, percentile,
  rangeStart, thin, topicHighlights, type ProgressRange,
} from "../utils/progressMath.js";
import { cachedProgress } from "./progressCache.js";

const MAX_SERIES_POINTS = 366;
const WINDOWS = { week: 7, month: 30 } as const;

type Account = { id: number; platform: string; username: string; verifiedAt: Date | null; activitySupported: boolean };
type ActivityRow = { day: Date; platform: string; count: number };
type StatRow = { accountId: number; day: Date; rating: number | null; solved: number | null; easy: number | null; medium: number | null; hard: number | null };
type StatPoint = Omit<StatRow, "accountId" | "day"> & { day: number };
type IslandRow = { scope: string; longest: number; lastEnd: Date; lastLen: number };
type CoverageRow = { id: number; activityFrom: Date | null; statsFrom: Date | null };
type SizeRow = { total: number; behind: number };

const iso = (value: Date | null) => (value ? dayKey(value.getTime()) : null);
const sum = (values: Array<number | null | undefined>) => {
  const known = values.filter((value): value is number => value != null);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
};

async function sizeOf(points: number, batch: string | null) {
  const [row] = await prisma.$queryRaw<SizeRow[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE round(l.score * ${GLOBAL_SCALE}) < ${points})::int AS behind
    FROM "Leaderboard" l JOIN "User" u ON u.id = l."userId"
    WHERE u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
      ${batch ? Prisma.sql`AND u.batch = ${batch}` : Prisma.empty}`;
  return row;
}

/** Ranked percentiles use the same population as the public leaderboards: verified and visible users only. */
async function rankings(userId: number, visible: boolean, batch: string | null) {
  if (!visible) return { status: "hidden" as const, global: null, batch: null };
  const board = await LeaderboardService.getRank({ kind: "global" }, userId);
  if (!board) return { status: "unranked" as const, global: null, batch: null };
  const points = Math.round(Number(board.score) * GLOBAL_SCALE);
  const place = async (filters: { batch?: string }) => {
    const [mine, size] = await Promise.all([
      filters.batch ? LeaderboardService.getRank({ kind: "global", batch: filters.batch }, userId) : board,
      sizeOf(points, filters.batch ?? null),
    ]);
    return mine ? { rank: mine.rank, of: size.total, percentile: percentile(size.behind, size.total) } : null;
  };
  const [global, inBatch] = await Promise.all([place({}), batch ? place({ batch }) : null]);
  return { status: "ranked" as const, global, batch: inBatch ? { label: batch, ...inBatch } : null };
}

function emptyProgress(user: { id: number; name: string | null; avatarUrl: string | null; batch: string | null; branch: string | null; timezone: string },
  range: ProgressRange, isOwner: boolean, today: number, visible: boolean) {
  return {
    user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl, batch: user.batch, branch: user.branch },
    range, isOwner, timezone: user.timezone, generatedAt: new Date().toISOString(), today: dayKey(today),
    platforms: [], heatmap: { from: null, to: dayKey(today), days: [] }, ratings: {},
    solved: { totals: {}, series: {} }, topics: { available: false, items: [], radar: [], strengths: [], leastPracticed: [] },
    streaks: { combined: { current: 0, longest: 0 }, byPlatform: {} }, deltas: { week: null, month: null },
    rankings: { status: visible ? "unranked" as const : "hidden" as const, global: null, batch: null },
  };
}

async function buildProgress(userId: number, range: ProgressRange, isOwner: boolean) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, avatarUrl: true, batch: true, branch: true, timezone: true, leaderboardVisibility: true },
  });
  if (!user) return null;
  const visible = user.leaderboardVisibility === "GLOBAL_AND_GROUPS";
  if (!isOwner && !visible) return null;

  const today = calendarDay(new Date(), user.timezone).getTime();
  const accounts: Account[] = await prisma.linkedAccount.findMany({
    where: { userId, archivedAt: null, ...(isOwner ? {} : { verifiedAt: { not: null } }) },
    orderBy: { id: "asc" },
    select: { id: true, platform: true, username: true, verifiedAt: true, activitySupported: true },
  });
  if (!accounts.length) return emptyProgress(user, range, isOwner, today, visible);

  const ids = accounts.map((account) => account.id);
  const platformOf = new Map(accounts.map((account) => [account.id, account.platform]));
  const from = rangeStart(range, today);
  // Week and month comparisons need history that a 30-day range may not otherwise load.
  const windowFrom = from === null ? null : Math.min(from, today - DELTA_WINDOW_DAYS * DAY_MS);
  const activityFloor = windowFrom === null ? Prisma.empty : Prisma.sql`AND d.date >= ${dayKey(windowFrom)}::date`;
  const statFloor = dayKey(windowFrom ?? 0);

  const [activity, islands, coverage, stats, contests, tags, rankingResult] = await Promise.all([
    prisma.$queryRaw<ActivityRow[]>`
      SELECT d.date::date AS day, a.platform, sum(d.count)::int AS count
      FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
      WHERE a.id = ANY(${ids}::int[]) AND d.count > 0 ${activityFloor}
      GROUP BY 1, 2 ORDER BY 1`,
    prisma.$queryRaw<IslandRow[]>`
      WITH days AS (
        SELECT d.date::date AS day, a.platform
        FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
        WHERE a.id = ANY(${ids}::int[]) AND d.count > 0
        GROUP BY 1, 2
      ), scoped AS (
        SELECT platform AS scope, day, false AS frozen FROM days
        UNION ALL SELECT 'all', day, false FROM days GROUP BY day
        -- A streak freeze bridges the combined streak only, and adds nothing to its length.
        UNION ALL SELECT 'all', f.date, true FROM "StreakFreeze" f
          WHERE f."userId" = ${userId} AND NOT EXISTS (SELECT 1 FROM days WHERE days.day = f.date)
      ), grouped AS (
        SELECT scope, day, frozen, day - (row_number() OVER (PARTITION BY scope ORDER BY day))::int AS g FROM scoped
      ), islands AS (
        SELECT scope, max(day) AS "end", count(*) FILTER (WHERE NOT frozen)::int AS len FROM grouped GROUP BY scope, g
      )
      SELECT scope, max(len)::int AS longest,
        (array_agg("end" ORDER BY "end" DESC))[1] AS "lastEnd", (array_agg(len ORDER BY "end" DESC))[1]::int AS "lastLen"
      FROM islands GROUP BY scope`,
    prisma.$queryRaw<CoverageRow[]>`
      SELECT a.id,
        (SELECT min(d.date)::date FROM "DailyActivity" d WHERE d."linkedAccountId" = a.id) AS "activityFrom",
        (SELECT min(s.date) FROM "DailyStat" s WHERE s."linkedAccountId" = a.id) AS "statsFrom"
      FROM "LinkedAccount" a WHERE a.id = ANY(${ids}::int[])`,
    prisma.$queryRaw<StatRow[]>`
      SELECT s."linkedAccountId" AS "accountId", s.date AS day, s.rating, s."problemsSolved" AS solved, s.easy, s.medium, s.hard
      FROM "DailyStat" s WHERE s."linkedAccountId" = ANY(${ids}::int[]) AND s.date >= ${statFloor}::date
      UNION ALL
      SELECT b."linkedAccountId", b.date, b.rating, b."problemsSolved", b.easy, b.medium, b.hard
      FROM unnest(${ids}::int[]) AS acc(id)
      CROSS JOIN LATERAL (
        SELECT * FROM "DailyStat" s WHERE s."linkedAccountId" = acc.id AND s.date < ${statFloor}::date
        ORDER BY s.date DESC LIMIT 1
      ) b
      ORDER BY day`,
    prisma.contestResult.findMany({
      where: { linkedAccountId: { in: ids } }, orderBy: { date: "asc" },
      select: { linkedAccountId: true, contestId: true, contestName: true, date: true, rank: true, oldRating: true, newRating: true },
    }),
    prisma.tagStat.findMany({ where: { linkedAccountId: { in: ids }, solvedCount: { gt: 0 } }, select: { linkedAccountId: true, tag: true, solvedCount: true } }),
    rankings(userId, visible, user.batch),
  ]);

  const coverageById = new Map(coverage.map((row) => [row.id, row]));
  const platforms = accounts.map((account) => {
    const rows = coverageById.get(account.id);
    const accountContests = contests.filter((contest) => contest.linkedAccountId === account.id).length;
    const accountTags = tags.filter((tag) => tag.linkedAccountId === account.id).length;
    const accountStats = stats.filter((row) => row.accountId === account.id);
    return {
      accountId: account.id, platform: account.platform, username: account.username, verified: account.verifiedAt !== null,
      coverage: {
        activity: { supported: account.activitySupported, from: iso(rows?.activityFrom ?? null) },
        stats: { from: iso(rows?.statsFrom ?? null) },
        difficulty: accountStats.some((row) => row.easy !== null || row.medium !== null || row.hard !== null),
        contests: accountContests,
        topics: accountTags,
      },
    };
  });

  // Heatmap: only days with activity are listed. Missing days after `activity.from` are genuine zeros;
  // days before it, or on platforms without activity data, are unavailable.
  const rangeFloor = from ?? -Infinity;
  const heat = new Map<string, { date: string; total: number; byPlatform: Record<string, number> }>();
  for (const row of activity) {
    if (row.day.getTime() < rangeFloor) continue;
    const key = dayKey(row.day.getTime());
    const entry = heat.get(key) ?? { date: key, total: 0, byPlatform: {} };
    entry.total += row.count;
    entry.byPlatform[row.platform] = (entry.byPlatform[row.platform] ?? 0) + row.count;
    heat.set(key, entry);
  }

  const pointsByAccount = new Map<number, StatPoint[]>();
  for (const row of stats) {
    const list = pointsByAccount.get(row.accountId) ?? [];
    list.push({ day: row.day.getTime(), rating: row.rating, solved: row.solved, easy: row.easy, medium: row.medium, hard: row.hard });
    pointsByAccount.set(row.accountId, list);
  }

  const ratings: Record<string, { current: number | null; peak: number | null; points: Array<{ date: string; rating: number }>; contests: unknown[] }> = {};
  const solvedSeries: Record<string, unknown[]> = {};
  const solvedTotals: Record<string, number | null> = {};
  const ratingTimelines = new Map<string, Array<{ day: number; rating: number }>>();
  const solvedTimelines = new Map<string, StatPoint[]>();

  for (const account of accounts) {
    const own = pointsByAccount.get(account.id) ?? [];
    const accountContests = contests.filter((contest) => contest.linkedAccountId === account.id);
    // Contest results reach back before tracking began; daily observations fill in between contests.
    const merged = new Map<number, number>();
    for (const contest of accountContests) if (contest.newRating !== null) merged.set(calendarDayOf(contest.date), contest.newRating);
    for (const point of own) if (point.rating !== null) merged.set(point.day, point.rating);
    const timeline = [...merged].sort((a, b) => a[0] - b[0]).map(([day, rating]) => ({ day, rating }));
    ratingTimelines.set(account.platform, timeline);
    solvedTimelines.set(account.platform, own);
    ratings[account.platform] = {
      current: timeline.at(-1)?.rating ?? null,
      peak: timeline.length ? Math.max(...timeline.map((point) => point.rating)) : null,
      points: thin(timeline.filter((point) => point.day >= rangeFloor), MAX_SERIES_POINTS)
        .map((point) => ({ date: dayKey(point.day), rating: point.rating })),
      contests: accountContests.filter((contest) => calendarDayOf(contest.date) >= rangeFloor).map((contest) => ({
        date: dayKey(calendarDayOf(contest.date)), contestId: contest.contestId, name: contest.contestName,
        rank: contest.rank, oldRating: contest.oldRating, newRating: contest.newRating,
      })),
    };
    const inRange = own.filter((point) => point.day >= rangeFloor && point.solved !== null);
    solvedSeries[account.platform] = thin(inRange, MAX_SERIES_POINTS).map((point) => ({
      date: dayKey(point.day), total: point.solved, easy: point.easy, medium: point.medium, hard: point.hard,
    }));
    solvedTotals[account.platform] = own.length ? [...own].reverse().find((point) => point.solved !== null)?.solved ?? null : null;
  }

  const delta = (days: number) => {
    const byPlatform: Record<string, unknown> = {};
    for (const account of accounts) {
      const platform = account.platform;
      const solvedNow = asOf(solvedTimelines.get(platform) ?? [], today);
      const solvedThen = asOf(solvedTimelines.get(platform) ?? [], today - days * DAY_MS);
      const ratingNow = asOf(ratingTimelines.get(platform) ?? [], today);
      const ratingThen = asOf(ratingTimelines.get(platform) ?? [], today - days * DAY_MS);
      const count = (lo: number, hi: number) => activity
        .filter((row) => row.platform === platform && row.day.getTime() >= lo && row.day.getTime() <= hi)
        .reduce((total, row) => total + row.count, 0);
      byPlatform[platform] = {
        activity: { current: count(today - (days - 1) * DAY_MS, today), previous: count(today - (2 * days - 1) * DAY_MS, today - days * DAY_MS) },
        solved: change(solvedNow?.solved, solvedThen?.solved),
        rating: change(ratingNow?.rating, ratingThen?.rating),
      };
    }
    const activeDays = (lo: number, hi: number) => new Set(activity
      .filter((row) => row.day.getTime() >= lo && row.day.getTime() <= hi).map((row) => row.day.getTime())).size;
    return {
      days, byPlatform,
      combined: { activeDays: { current: activeDays(today - (days - 1) * DAY_MS, today), previous: activeDays(today - (2 * days - 1) * DAY_MS, today - days * DAY_MS) } },
    };
  };

  const islandOf = new Map(islands.map((row) => [row.scope, row]));
  const streakOf = (scope: string) => {
    const row = islandOf.get(scope);
    return { current: row ? currentStreak(row.lastEnd.getTime(), row.lastLen, today) : 0, longest: row?.longest ?? 0 };
  };

  const topics = normalizeTopics(tags.map((tag) => ({ platform: platformOf.get(tag.linkedAccountId)!, tag: tag.tag, solved: tag.solvedCount })));
  const best = topics[0]?.share ?? 0;

  return {
    user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl, batch: user.batch, branch: user.branch },
    range, isOwner, timezone: user.timezone, generatedAt: new Date().toISOString(), today: dayKey(today),
    platforms,
    heatmap: { from: from === null ? null : dayKey(from), to: dayKey(today), days: [...heat.values()] },
    ratings,
    solved: { totals: { ...solvedTotals, combined: sum(Object.values(solvedTotals)) }, series: solvedSeries },
    // Topic counts are current totals, so they do not change with the selected range.
    topics: {
      available: topics.length > 0,
      items: topics.slice(0, 30).map((topic) => ({ ...topic, share: Number(topic.share.toFixed(4)) })),
      radar: topics.slice(0, 8).map((topic) => ({ tag: topic.tag, score: best ? Number((topic.share / best).toFixed(3)) : 0, solved: topic.solved })),
      ...topicHighlights(topics),
    },
    streaks: {
      combined: streakOf("all"),
      byPlatform: Object.fromEntries(accounts.map((account) => [account.platform, streakOf(account.platform)])),
    },
    deltas: { week: delta(WINDOWS.week), month: delta(WINDOWS.month) },
    rankings: rankingResult,
  };
}

const calendarDayOf = (value: Date) => Math.floor(value.getTime() / DAY_MS) * DAY_MS;

/** Self (full detail) or others (public, verified, visible users only). Returns null when not viewable. */
export function getProgress(userId: number, range: ProgressRange, isOwner: boolean) {
  return cachedProgress(userId, `${range}:${isOwner ? "owner" : "public"}`, () => buildProgress(userId, range, isOwner));
}
