CREATE TYPE "AccountSyncStatus" AS ENUM ('PENDING_SYNC', 'OK', 'FAILED');

ALTER TABLE "LinkedAccount"
    ADD COLUMN "syncStatus" "AccountSyncStatus" NOT NULL DEFAULT 'PENDING_SYNC',
    ADD COLUMN "lastSyncedAt" TIMESTAMP(3),
    ADD COLUMN "lastError" TEXT;

UPDATE "LinkedAccount" a
SET "syncStatus" = 'OK', "lastSyncedAt" = s."lastSyncedAt"
FROM (
    SELECT "linkedAccountId", MAX("createdAt") AS "lastSyncedAt"
    FROM "PlatformSnapshot"
    GROUP BY "linkedAccountId"
) s
WHERE a.id = s."linkedAccountId";

CREATE INDEX "LinkedAccount_userId_platform_idx" ON "LinkedAccount"("userId", "platform");
CREATE INDEX "LinkedAccount_lastSyncedAt_idx" ON "LinkedAccount"("lastSyncedAt");

ALTER TABLE "PlatformSnapshot" DROP CONSTRAINT "PlatformSnapshot_linkedAccountId_fkey";
ALTER TABLE "PlatformSnapshot" ADD CONSTRAINT "PlatformSnapshot_linkedAccountId_fkey"
    FOREIGN KEY ("linkedAccountId") REFERENCES "LinkedAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DailyActivity" DROP CONSTRAINT "DailyActivity_linkedAccountId_fkey";
ALTER TABLE "DailyActivity" ADD CONSTRAINT "DailyActivity_linkedAccountId_fkey"
    FOREIGN KEY ("linkedAccountId") REFERENCES "LinkedAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AccountQueueTask" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "accountId" INTEGER,
    "platform" TEXT,
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
