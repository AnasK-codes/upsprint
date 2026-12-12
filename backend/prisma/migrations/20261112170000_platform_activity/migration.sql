ALTER TABLE "User"
  ADD COLUMN timezone TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN "combinedStreak" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "combinedActiveDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "combinedLastActivityDate" TIMESTAMP(3);
CREATE INDEX "User_combinedStreak_combinedActiveDays_idx" ON "User" ("combinedStreak", "combinedActiveDays");

ALTER TABLE "LinkedAccount"
  ADD COLUMN "activitySupported" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "submissionWatermark" BIGINT;

CREATE TABLE "CodeforcesAcceptedSubmission" (
  "linkedAccountId" INTEGER NOT NULL REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "submissionId" BIGINT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL,
  "problemKey" TEXT NOT NULL,
  tags TEXT[] NOT NULL,
  PRIMARY KEY ("linkedAccountId", "submissionId")
);

UPDATE "LinkedAccount" SET "activitySupported" = true WHERE platform = 'leetcode';

-- Existing calendars were stored as UTC dates. Initialize the combined profile before
-- the first new worker sync, grouping repeated activity across different accounts.
WITH days AS (
  SELECT DISTINCT a."userId", d.date::date AS day
  FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
  WHERE d.count > 0 AND d.date::date <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
), ordered AS (
  SELECT "userId", day, ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY day DESC) AS position
  FROM days
), totals AS (
  SELECT "userId", MAX(day) AS last_day, COUNT(*)::int AS active_days,
    COUNT(*) FILTER (WHERE day + (position - 1)::int = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date)::int AS streak_today,
    COUNT(*) FILTER (WHERE day + (position - 1)::int = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1)::int AS streak_yesterday
  FROM ordered GROUP BY "userId"
)
UPDATE "User" u SET "combinedLastActivityDate" = t.last_day, "combinedActiveDays" = t.active_days,
  "combinedStreak" = COALESCE(NULLIF(t.streak_today, 0), t.streak_yesterday)
FROM totals t WHERE u.id = t."userId";
