BEGIN;

ALTER TABLE "LinkedAccount"
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ADD COLUMN "verificationGraceUntil" TIMESTAMP(3),
  ADD COLUMN "verificationCodeHash" TEXT,
  ADD COLUMN "verificationExpiresAt" TIMESTAMP(3),
  ADD COLUMN "archivedAt" TIMESTAMP(3);

UPDATE "LinkedAccount"
SET "verificationGraceUntil" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + INTERVAL '30 days';

CREATE UNIQUE INDEX "LinkedAccount_verified_platform_handle_key"
  ON "LinkedAccount" (platform, lower(btrim(username) COLLATE "C"))
  WHERE "verifiedAt" IS NOT NULL AND "archivedAt" IS NULL;

ALTER TABLE "User" ADD COLUMN "ownershipProjection" TEXT;
CREATE INDEX "User_ownershipProjection_pending_idx"
  ON "User" (id) WHERE "ownershipProjection" IS NOT NULL;

-- Previous competition projections included handles whose ownership was never checked.
DELETE FROM "Leaderboard";
UPDATE "User" SET "combinedStreak" = 0, "combinedActiveDays" = 0, "combinedLastActivityDate" = NULL
WHERE "combinedStreak" <> 0 OR "combinedActiveDays" <> 0 OR "combinedLastActivityDate" IS NOT NULL;

COMMIT;
