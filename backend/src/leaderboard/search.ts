import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { eligibleAccount } from "./eligibility.js";

type PublicCoder = { id: number; name: string | null; handle: string | null; platform: string | null };

export function searchPublicCoders(query: string) {
  const handleOnly = query.startsWith("@");
  const prefix = query.replace(/^@/, "").replace(/[\\%_]/g, "\\$&") + "%";
  const publicRank = Prisma.sql`
    u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
    AND (u."combinedStreak" > 0 OR EXISTS (SELECT 1 FROM "Leaderboard" l WHERE l."userId" = u.id))
  `;
  const names = handleOnly ? Prisma.empty : Prisma.sql`
    UNION ALL
    (SELECT u.id, u.name, NULL::text AS handle, NULL::text AS platform
      FROM "User" u
      WHERE lower(u.name) LIKE lower(${prefix}) AND ${publicRank}
      ORDER BY lower(u.name), u.id LIMIT 12)
  `;
  return prisma.$queryRaw<PublicCoder[]>`
    WITH matches AS (
      (SELECT u.id, u.name, a.username AS handle, a.platform
        FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId"
        WHERE lower(a.username) LIKE lower(${prefix}) AND ${eligibleAccount("a")} AND ${publicRank}
        ORDER BY lower(a.username), u.id, a.id LIMIT 24)
      ${names}
    )
    SELECT id, name, handle, platform FROM (
      SELECT DISTINCT ON (id) id, name, handle, platform
      FROM matches ORDER BY id, handle NULLS LAST, platform
    ) unique_users
    ORDER BY handle IS NULL, lower(COALESCE(handle, name)), id LIMIT 8
  `;
}
