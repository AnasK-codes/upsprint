-- Worst-case data for UI and API stress testing. Run after `npm run seed`, on a *bench* database only:
--   psql -d upsprint_bench -v ON_ERROR_STOP=1 -f benchmarks/seed/stress.sql
-- Then `npm run badges:backfill` in backend/ must have run once (badge catalog) and the leaderboard
-- must be rebuilt. Safe to run once per seed.
-- Test login (local only): stress@bench.local / StressTest!2026
BEGIN;
DO $$ BEGIN
  IF current_database() NOT LIKE '%bench%' THEN RAISE EXCEPTION 'Refusing: database name must contain "bench".'; END IF;
END $$;

-- The stress user: longest allowed name with no break points, and a very long email.
INSERT INTO "User" (email, password, name, batch, branch, "onboardingStep", timezone,
                    "combinedStreak", "combinedActiveDays", "combinedLastActivityDate")
VALUES ('stress@bench.local', '$2b$10$KEMaAI4pMQtlfabg/RuWEOeTqPvj5r3V7QGPqk5MmqldEUhguIyzS',
        rpad('Maximilian', 100, 'Wolfeschlegelsteinhausen'), '2024', 'CSE', 4, 'Asia/Kolkata', 99999, 99999, CURRENT_DATE);
SELECT id AS me FROM "User" WHERE email = 'stress@bench.local' \gset

-- Rivals that share page one of every board: long unbroken names, long spaced names, non-Latin, emoji.
INSERT INTO "User" (email, name, batch, branch, "combinedStreak", "combinedActiveDays", "combinedLastActivityDate")
SELECT 'rival' || i || '.' || repeat('verylongmailbox', 10) || '@bench.local',
       left(CASE i % 4
         WHEN 0 THEN repeat('Unbreakable', 10)
         WHEN 1 THEN repeat('Venkata Subrahmanya Lakshmi Narasimha ', 3)
         WHEN 2 THEN repeat('अनन्तपद्मनाभ', 9)
         ELSE repeat('🚀CodeNinja', 9) END, 100),
       '2024', 'CSE', 99999 - i, 99999 - i, CURRENT_DATE
FROM generate_series(1, 40) i;

CREATE TEMP TABLE people AS
  SELECT id, CASE WHEN id = :me THEN 0 ELSE row_number() OVER (ORDER BY id) END AS n
  FROM "User" WHERE email = 'stress@bench.local' OR email LIKE 'rival%';

INSERT INTO "LinkedAccount" ("userId", platform, username, "currentStreak", "totalActiveDays", "lastActivityDate",
                             "activitySupported", "verifiedAt", "syncStatus", "lastSyncedAt")
SELECT p.id, pl, left(pl || '_' || p.n || '_' || repeat('longhandle', 10), 100), 99999 - p.n, 99999, CURRENT_DATE,
       true, now(), 'OK', now()
FROM people p CROSS JOIN unnest(ARRAY['leetcode', 'codeforces', 'codechef', 'atcoder']) pl;

INSERT INTO "PlatformStatsCurrent" ("linkedAccountId", rating, "maxRating", "problemsSolved", easy, medium, hard,
                                    "rankTitle", "globalRank", "updatedAt")
SELECT a.id, 9999999 - p.n, 9999999, 9999999 - p.n, 3333333, 3333333, 3333333,
       'international legendary grandmaster', 2000000000, now()
FROM "LinkedAccount" a JOIN people p ON p.id = a."userId";

-- Five years of daily activity, stats and ratings for the stress user (every chart at maximum density).
INSERT INTO "DailyActivity" ("linkedAccountId", date, count, "updatedAt")
SELECT a.id, CURRENT_DATE - d, 9999, now()
FROM "LinkedAccount" a CROSS JOIN generate_series(0, 1824) d WHERE a."userId" = :me;

INSERT INTO "DailyStat" ("linkedAccountId", date, "observedAt", rating, "problemsSolved", easy, medium, hard)
SELECT a.id, CURRENT_DATE - d, now() - d * interval '1 day', 9999999 - d * 1000, 9999999 - d * 1000, 3333333, 3333333, 3333333
FROM "LinkedAccount" a CROSS JOIN generate_series(0, 1824) d WHERE a."userId" = :me;

INSERT INTO "ContestResult" ("linkedAccountId", platform, "contestId", "contestName", date, rank, "oldRating", "newRating")
SELECT a.id, a.platform, 'stress-' || i,
       'Educational Rated Round ' || i || ' (Div. 1 + Div. 2) ' || repeat('SponsoredByAVeryLongCompanyName', 4),
       now() - i * interval '3 days', 2000000000, 1000000 + i, 9999999 - i
FROM "LinkedAccount" a CROSS JOIN generate_series(1, 500) i WHERE a."userId" = :me;

INSERT INTO "TagStat" ("linkedAccountId", tag, "solvedCount")
SELECT a.id, CASE WHEN i % 3 = 0 THEN 'extremely-long-topic-name-without-any-spaces-' || i ELSE 'topic ' || i || ' with several words in it' END,
       999999 - i
FROM "LinkedAccount" a CROSS JOIN generate_series(1, 150) i WHERE a."userId" = :me;

-- 80 groups with maximum-length names and descriptions; the first one holds 5,000 members.
INSERT INTO "Group" (name, description, code, "updatedAt")
SELECT CASE WHEN i % 2 = 0 THEN left('Group' || i || repeat('Supercalifragilistic', 3), 50)
            ELSE left('Group ' || i || ' of the very competitive programmers club', 50) END,
       CASE WHEN i % 2 = 0 THEN repeat('d', 200) ELSE left(repeat('We solve problems every single day. ', 8), 200) END,
       'STRESS' || lpad(i::text, 2, '0'), now()
FROM generate_series(1, 80) i;

INSERT INTO "GroupMember" ("userId", "groupId", role)
SELECT :me, id, 'ADMIN' FROM "Group" WHERE code LIKE 'STRESS%';

INSERT INTO "GroupMember" ("userId", "groupId", role)
SELECT u.id, g.id, 'MEMBER' FROM "Group" g,
  (SELECT id FROM "User" WHERE id <> :me ORDER BY (email LIKE 'rival%') DESC, id LIMIT 4999) u
WHERE g.code = 'STRESS01';

INSERT INTO "Notification" ("userId", type, title, body, url, "dedupeKey", "createdAt")
SELECT :me, 'badge.awarded',
       CASE WHEN i % 2 = 0 THEN 'Badge' || repeat('Unlocked', 20) ELSE 'Contest reminder: ' || repeat('a long contest name ', 6) END,
       CASE WHEN i % 2 = 0 THEN repeat('x', 500) ELSE repeat('You moved up the leaderboard. ', 15) END,
       '/dashboard', 'stress-' || i, now() - i * interval '1 minute'
FROM generate_series(1, 5000) i;

INSERT INTO "Goal" ("userId", period, target, platform)
SELECT :me, (CASE WHEN i % 2 = 0 THEN 'DAILY' ELSE 'WEEKLY' END)::"GoalPeriod", 500,
       (ARRAY['leetcode', 'codeforces', 'codechef', 'atcoder', NULL])[1 + i % 5]
FROM generate_series(1, 10) i;

INSERT INTO "UserBadge" ("userId", "badgeId") SELECT :me, id FROM "Badge";

INSERT INTO "Contest" (platform, "externalId", name, "startsAt", "durationSeconds", url)
SELECT (ARRAY['leetcode', 'codeforces', 'codechef', 'atcoder'])[1 + i % 4], 'stress-' || i,
       CASE WHEN i % 2 = 0 THEN 'Round' || i || repeat('Championship', 15) ELSE 'Weekly Contest ' || i || ' ' || repeat('presented by sponsors ', 6) END,
       now() + i * interval '2 hours', 999 * 3600, 'https://example.com/contest/' || i
FROM generate_series(1, 400) i;

COMMIT;
ANALYZE;
