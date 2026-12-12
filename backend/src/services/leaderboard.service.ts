import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { competitionRanks } from "../utils/ranking.js";


import { currentStatsJoin } from "./platformStatsRead.js";

type RankedAccountStats = { rating: number | null; platform: string; userId: number };

export async function fetchLatestSnapshotsWithAccountUser(db: Prisma.TransactionClient = prisma) {
  return db.$queryRaw<RankedAccountStats[]>`
    SELECT ps.rating, a.platform, a."userId"
    FROM "LinkedAccount" a
    ${currentStatsJoin}
  `;
}

/**
 * Normalizes a platform-specific rating to a 0-1 scale.
 * 
 * Logic:
 * - Codeforces: Max ~4000 (Grandmaster+)
 * - CodeChef: Max ~3500
 * - LeetCode: Max ~3000
 * 
 * We clamp the result to 1.0 to prevent outlier outliers from skewing the scale excessively.
 * @param platform - The platform name (case-insensitive)
 * @param ratingValue - The raw rating from the platform
 */
export function normalizeRating(platform: string, ratingValue: number): number {
  let max = 3000;
  if (platform.toLowerCase() === "codeforces") max = 4000;
  else if (platform.toLowerCase() === "codechef") max = 3500;

  if (!ratingValue) return 0;
  return Math.min(1, ratingValue / max);
}

export function computeScore(platform: string, ratingValue: number | null | undefined, weight = 1) {
  const rating = ratingValue ?? 0;
  const normalized = normalizeRating(platform, rating);
  return normalized * weight * 1000;
}

export async function getLeetCodeLeaderboard(
  page = 1,
  limit = 50,
  filters?: { batch?: string; branch?: string }
) {
  const skip = (page - 1) * limit;

  const batchFilter = filters?.batch
    ? Prisma.sql`AND u.batch = ${filters.batch}`
    : Prisma.empty;
  const branchFilter = filters?.branch
    ? Prisma.sql`AND u.branch = ${filters.branch}`
    : Prisma.empty;

  // Fetch latest LeetCode snapshots
  const rows = await prisma.$queryRaw`
    SELECT
      u.id as "userId",
      u.name,
      u."avatarUrl",
      ps.rating,
      ps."problemsSolved",
      ps."rankTitle",
      a.username as "handle",
      RANK() OVER (
        ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST
      ) AS "rnk"
    FROM "LinkedAccount" a
    JOIN "User" u ON u.id = a."userId"
    ${currentStatsJoin}
    WHERE a.platform = 'leetcode'
      AND u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
      ${batchFilter}
      ${branchFilter}
    ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST
    OFFSET ${skip}
    LIMIT ${limit}
  `;



  // Map to LeaderboardEntry structure expected by frontend
  const mapped = (rows as any[]).map((row) => ({
    id: row.userId, // Use userId as the row ID
    rank: Number(row.rnk),
    score: row.rating || 0,
    user: {
      id: row.userId,
      name: row.name || row.handle || "Unknown",
    },
  }));

  return mapped;
}

/**
 * Generic leaderboard fetcher for any specific platform (LeetCode, Codeforces, CodeChef).
 * Returns raw rating as score.
 */
export async function getPlatformLeaderboard(
  platform: string,
  page = 1,
  limit = 50,
  filters?: { batch?: string; branch?: string }
) {
  const skip = (page - 1) * limit;
  const platformName = platform.toLowerCase();

  const batchFilter = filters?.batch
    ? Prisma.sql`AND u.batch = ${filters.batch}`
    : Prisma.empty;
  const branchFilter = filters?.branch
    ? Prisma.sql`AND u.branch = ${filters.branch}`
    : Prisma.empty;

  const rows = await prisma.$queryRaw`
    SELECT
      u.id as "userId",
      u.name,
      u."avatarUrl",
      ps.rating,
      ps."problemsSolved",
      ps."rankTitle",
      a.username as "handle",
      RANK() OVER (
        ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST
      ) AS "rnk"
    FROM "LinkedAccount" a
    JOIN "User" u ON u.id = a."userId"
    ${currentStatsJoin}
    WHERE a.platform = ${platformName}
      AND u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
      ${batchFilter}
      ${branchFilter}
    ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST
    OFFSET ${skip}
    LIMIT ${limit}
  `;

  // Map to common structure
  const mapped = (rows as any[]).map((row) => ({
    id: row.userId,
    rank: Number(row.rnk),
    score: row.rating || 0,
    scoreType: platformName,
    user: {
      id: row.userId,
      name: row.name || row.handle || "Unknown",
      avatarUrl: row.avatarUrl,
      handle: row.handle
    },
    meta: {
      rankTitle: row.rankTitle,
      problemsSolved: row.problemsSolved
    }
  }));

  return mapped;
}

export async function getDailyActivityLeaderboard(
  page = 1,
  limit = 50,
  filters?: { batch?: string; branch?: string; platform?: string }
) {
  const skip = (page - 1) * limit;
  const platform = filters?.platform?.toLowerCase() || "leetcode";

  if (platform === "all") return getCombinedActivityLeaderboard(page, limit, filters);
  const where: Prisma.LinkedAccountWhereInput = {
    platform,
    totalActiveDays: { gt: 0 },
    user: {
      batch: filters?.batch,
      branch: filters?.branch,
      leaderboardVisibility: "GLOBAL_AND_GROUPS",
    },
  };

  // Fetch accounts ordered by streak
  const rows = await prisma.linkedAccount.findMany({
    where,
    orderBy: [
      { currentStreak: "desc" },
      { totalActiveDays: "desc" },
      { id: "asc" },
    ],
    skip,
    take: limit,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatarUrl: true
        }
      }
    }
  });

  // Standard competition ranking on (streak, total days). When the page starts
  // mid-list, the first row may tie with rows on earlier pages, so its rank is
  // 1 + the number of rows strictly ahead of it.
  let firstRank = skip + 1;
  if (skip > 0 && rows.length > 0) {
    const first = rows[0];
    const ahead = await prisma.linkedAccount.count({
      where: {
        AND: [
          where,
          {
            OR: [
              { currentStreak: { gt: first.currentStreak } },
              { currentStreak: first.currentStreak, totalActiveDays: { gt: first.totalActiveDays } },
            ],
          },
        ],
      },
    });
    firstRank = ahead + 1;
  }
  const ranks = competitionRanks(rows, (r) => `${r.currentStreak}:${r.totalActiveDays}`, skip, firstRank);

  return rows.map((row: any, index) => ({
    rank: ranks[index],
    user: row.user,
    currentStreak: row.currentStreak,
    totalActiveDays: row.totalActiveDays,
    lastActivityDate: row.lastActivityDate
  }));
}


async function getCombinedActivityLeaderboard(
  page: number, limit: number, filters?: { batch?: string; branch?: string }
) {
  const batch = filters?.batch && filters.batch !== "All" ? Prisma.sql`AND batch = ${filters.batch}` : Prisma.empty;
  const branch = filters?.branch && filters.branch !== "All" ? Prisma.sql`AND branch = ${filters.branch}` : Prisma.empty;
  const rows = await prisma.$queryRaw<Array<{
    id: number; name: string | null; avatarUrl: string | null; rank: bigint;
    currentStreak: number; totalActiveDays: number; lastActivityDate: Date | null;
  }>>`
    SELECT id, name, "avatarUrl", "combinedStreak" AS "currentStreak",
      "combinedActiveDays" AS "totalActiveDays", "combinedLastActivityDate" AS "lastActivityDate",
      RANK() OVER (ORDER BY "combinedStreak" DESC, "combinedActiveDays" DESC) AS rank
    FROM "User"
    WHERE "leaderboardVisibility" = 'GLOBAL_AND_GROUPS' AND "combinedActiveDays" > 0
      ${batch} ${branch}
    ORDER BY "combinedStreak" DESC, "combinedActiveDays" DESC, id ASC
    OFFSET ${(page - 1) * limit} LIMIT ${limit}
  `;
  return rows.map(({ id, name, avatarUrl, rank, ...activity }) => ({
    ...activity, rank: Number(rank), user: { id, name, avatarUrl },
  }));
}
