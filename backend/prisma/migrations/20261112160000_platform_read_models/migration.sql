ALTER TABLE "PlatformSnapshot" ADD COLUMN "payloadHash" TEXT;

CREATE TABLE "PlatformStatsCurrent" (
  "linkedAccountId" INTEGER PRIMARY KEY REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  rating INTEGER,
  "maxRating" INTEGER,
  "problemsSolved" INTEGER,
  easy INTEGER,
  medium INTEGER,
  hard INTEGER,
  "rankTitle" TEXT,
  "globalRank" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "DailyStat" (
  "linkedAccountId" INTEGER NOT NULL REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  date DATE NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL,
  rating INTEGER,
  "problemsSolved" INTEGER,
  easy INTEGER,
  medium INTEGER,
  hard INTEGER,
  PRIMARY KEY ("linkedAccountId", date)
);

CREATE TABLE "ContestResult" (
  "linkedAccountId" INTEGER NOT NULL REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  platform TEXT NOT NULL,
  "contestId" TEXT NOT NULL,
  "contestName" TEXT NOT NULL,
  date TIMESTAMP(3) NOT NULL,
  rank INTEGER,
  "oldRating" INTEGER,
  "newRating" INTEGER,
  PRIMARY KEY ("linkedAccountId", "contestId")
);
CREATE INDEX "ContestResult_linkedAccountId_date_idx" ON "ContestResult" ("linkedAccountId", date);

CREATE TABLE "TagStat" (
  "linkedAccountId" INTEGER NOT NULL REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  tag TEXT NOT NULL,
  "solvedCount" INTEGER NOT NULL,
  PRIMARY KEY ("linkedAccountId", tag)
);

CREATE TABLE "RawPlatformArchive" (
  "linkedAccountId" INTEGER NOT NULL REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "capturedAt" TIMESTAMP(3) NOT NULL,
  "payloadHash" TEXT NOT NULL,
  payload JSONB NOT NULL,
  PRIMARY KEY ("linkedAccountId", "capturedAt")
);
