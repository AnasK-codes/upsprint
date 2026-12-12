import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";

/**
 * While an account awaits backfill, use one indexed lookup for its legacy row.
 * Once populated, the current table supplies all ranking fields.
 * The caller joins a LinkedAccount using the alias a.
 */
export const currentStatsJoin = Prisma.sql`
  LEFT JOIN "PlatformStatsCurrent" current_stats ON current_stats."linkedAccountId" = a.id
  LEFT JOIN LATERAL (
    SELECT s.id AS snapshot_id, s.rating, s."rankTitle",
      CASE WHEN a.platform = 'codeforces' AND s."payloadHash" IS NULL THEN NULL ELSE s."problemsSolved" END AS "problemsSolved"
    FROM "PlatformSnapshot" s
    WHERE s."linkedAccountId" = a.id AND current_stats."linkedAccountId" IS NULL
    ORDER BY s."createdAt" DESC, s.id DESC LIMIT 1
  ) legacy ON true
  JOIN LATERAL (
    SELECT COALESCE(current_stats.rating, legacy.rating) rating,
           COALESCE(current_stats."rankTitle", legacy."rankTitle") "rankTitle",
           COALESCE(current_stats."problemsSolved", legacy."problemsSolved") "problemsSolved"
  ) ps ON current_stats."linkedAccountId" IS NOT NULL OR legacy.snapshot_id IS NOT NULL
`;

export interface AccountStats {
  id: number;
  rating: number | null;
  problemsSolved: number | null;
}

export async function readAccountStats(ids: number[]) {
  if (ids.length === 0) return new Map<number, AccountStats>();
  const rows = await prisma.$queryRaw<AccountStats[]>`
    SELECT a.id, ps.rating, ps."problemsSolved"
    FROM "LinkedAccount" a
    ${currentStatsJoin}
    WHERE a.id IN (${Prisma.join(ids)})
  `;
  return new Map(rows.map((row) => [row.id, row]));
}
