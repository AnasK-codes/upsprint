import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";

const normalizedSnapshot = Prisma.sql`
  s."linkedAccountId", s."createdAt", s.id, s.rating, s."rankTitle",
  CASE WHEN a.platform = 'codeforces' AND s."payloadHash" IS NULL THEN NULL ELSE s."problemsSolved" END "problemsSolved",
  CASE WHEN s."rawData"->>'maxRating' ~ '^[0-9]{1,9}$' THEN (s."rawData"->>'maxRating')::int END "maxRating",
  CASE
    WHEN s."rawData"->>'globalRank' ~ '^[0-9]{1,9}$' THEN (s."rawData"->>'globalRank')::int
    WHEN s."rawData"#>>'{userContestRanking,globalRanking}' ~ '^[0-9]{1,9}$' THEN (s."rawData"#>>'{userContestRanking,globalRanking}')::int
    WHEN s."rawData"#>>'{matchedUser,profile,ranking}' ~ '^[0-9]{1,9}$' THEN (s."rawData"#>>'{matchedUser,profile,ranking}')::int
  END "globalRank"
`;

function difficulty(label: string) {
  const path = `$.matchedUser.submitStats.acSubmissionNum[*] ? (@.difficulty == "${label}").count`;
  const value = Prisma.sql`COALESCE(s."rawData"->>${label.toLowerCase()},
    jsonb_path_query_first(s."rawData", ${path}::jsonpath)#>>'{}')`;
  return Prisma.sql`CASE WHEN ${value} ~ '^[0-9]{1,9}$' THEN (${value})::int END`;
}

export async function backfillStats({ afterId = 0, batchSize = 250, limit = Infinity, onBatch = (_id: number) => {} } = {}) {
  const [partitioning] = await prisma.$queryRaw<Array<{ enabled: boolean }>>`
    SELECT to_regprocedure('upsprint_ensure_month_partition(text,date)') IS NOT NULL AS enabled
  `;
  if (partitioning.enabled) {
    const months = await prisma.$queryRaw<Array<{ month: Date }>>`
      SELECT generate_series(
        date_trunc('month', (SELECT min("createdAt") FROM "PlatformSnapshot")),
        date_trunc('month', (SELECT max("createdAt") FROM "PlatformSnapshot")),
        '1 month'
      )::date AS month
    `;
    for (const { month } of months) {
      await prisma.$executeRaw`SELECT upsprint_ensure_month_partition('DailyStat', ${month}::date)`;
    }
  }
  let cursor = afterId;
  for (let batch = 0; batch < limit; batch++) {
    const accounts = await prisma.linkedAccount.findMany({
      where: { id: { gt: cursor } }, orderBy: { id: "asc" }, select: { id: true }, take: batchSize,
    });
    if (accounts.length === 0) break;
    const ids = Prisma.join(accounts.map((account) => account.id));
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        WITH latest AS (
          SELECT DISTINCT ON (s."linkedAccountId") ${normalizedSnapshot}, s."rawData"
          FROM "PlatformSnapshot" s JOIN "LinkedAccount" a ON a.id = s."linkedAccountId"
          WHERE s."linkedAccountId" IN (${ids})
          ORDER BY s."linkedAccountId", s."createdAt" DESC, s.id DESC
        )
        INSERT INTO "PlatformStatsCurrent" ("linkedAccountId", rating, "maxRating", "problemsSolved", easy, medium, hard, "rankTitle", "globalRank", "updatedAt")
        SELECT s."linkedAccountId", rating, "maxRating", "problemsSolved", ${difficulty("Easy")}, ${difficulty("Medium")}, ${difficulty("Hard")}, "rankTitle", "globalRank", "createdAt"
        FROM latest s
        ON CONFLICT ("linkedAccountId") DO UPDATE
        SET rating = EXCLUDED.rating, "maxRating" = EXCLUDED."maxRating", "problemsSolved" = EXCLUDED."problemsSolved",
          easy = EXCLUDED.easy, medium = EXCLUDED.medium, hard = EXCLUDED.hard, "rankTitle" = EXCLUDED."rankTitle",
          "globalRank" = EXCLUDED."globalRank", "updatedAt" = EXCLUDED."updatedAt"
        WHERE "PlatformStatsCurrent"."updatedAt" < EXCLUDED."updatedAt"
      `;
      await tx.$executeRaw`
        WITH daily AS (
          SELECT DISTINCT ON (s."linkedAccountId", s."createdAt"::date)
            s."linkedAccountId", s."createdAt", s.rating, s."rawData",
            CASE WHEN a.platform = 'codeforces' AND s."payloadHash" IS NULL THEN NULL ELSE s."problemsSolved" END "problemsSolved"
          FROM "PlatformSnapshot" s JOIN "LinkedAccount" a ON a.id = s."linkedAccountId"
          WHERE s."linkedAccountId" IN (${ids})
          ORDER BY s."linkedAccountId", s."createdAt"::date, s."createdAt" DESC, s.id DESC
        )
        INSERT INTO "DailyStat" ("linkedAccountId", date, "observedAt", rating, "problemsSolved", easy, medium, hard)
        SELECT s."linkedAccountId", "createdAt"::date, "createdAt", rating, "problemsSolved", ${difficulty("Easy")}, ${difficulty("Medium")}, ${difficulty("Hard")}
        FROM daily s
        ON CONFLICT ("linkedAccountId", date) DO UPDATE
        SET "observedAt" = EXCLUDED."observedAt", rating = EXCLUDED.rating, "problemsSolved" = EXCLUDED."problemsSolved",
          easy = EXCLUDED.easy, medium = EXCLUDED.medium, hard = EXCLUDED.hard
        WHERE "DailyStat"."observedAt" < EXCLUDED."observedAt"
      `;
    }, { timeout: 120_000 });
    cursor = accounts[accounts.length - 1].id;
    onBatch(cursor);
  }
  return cursor;
}
