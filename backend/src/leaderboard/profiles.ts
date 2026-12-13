import type { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { eligibleAccount, verifiedAccount } from "./eligibility.js";
import { currentStatsJoin } from "../services/platformStatsRead.js";

const profileSelect = {
  id: true, name: true, avatarUrl: true, batch: true, branch: true, leaderboardVisibility: true,
  combinedStreak: true, combinedActiveDays: true, combinedLastActivityDate: true,
  leaderboard: { select: { id: true, score: true, updatedAt: true } },
  groups: { select: { groupId: true } },
  accounts: {
    where: verifiedAccount,
    orderBy: { id: "asc" },
    select: { id: true, platform: true, username: true, currentStreak: true, totalActiveDays: true, lastActivityDate: true },
  },
} as const satisfies Prisma.UserSelect;

type DatabaseProfile = Prisma.UserGetPayload<{ select: typeof profileSelect }>;
type PlatformStats = { id: number; rating: number | null; problemsSolved: number | null; rankTitle: string | null };
export type BoardProfile = Omit<DatabaseProfile, "accounts"> & {
  accounts: Array<DatabaseProfile["accounts"][number] & { stats?: PlatformStats }>;
};

export async function readBoardProfiles(db: Prisma.TransactionClient, where: Prisma.UserWhereInput, take: number) {
  const profiles = await db.user.findMany({ where, take, orderBy: { id: "asc" }, select: profileSelect });
  if (!profiles.length) return [];
  const stats = await db.$queryRaw<PlatformStats[]>`
    SELECT a.id, ps.rating, ps."problemsSolved", ps."rankTitle"
    FROM "LinkedAccount" a
    ${currentStatsJoin}
    WHERE a."userId" = ANY(${profiles.map((profile) => profile.id)}::int[]) AND ${eligibleAccount("a")}
  `;
  const byAccount = new Map(stats.map((stat) => [stat.id, stat]));
  return profiles.map((profile) => ({
    ...profile,
    accounts: profile.accounts.map((account) => ({ ...account, stats: byAccount.get(account.id) })),
  }));
}

export async function fetchBoardProfiles(ids: number[]) {
  if (!ids.length) return [];
  return readBoardProfiles(prisma, { id: { in: ids } }, ids.length);
}
