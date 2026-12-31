-- A CodeChef page that could not be read was stored as a rating of 0. CodeChef never rates anyone 0,
-- so those rows mean "no rating". Safe to run again.
UPDATE "PlatformStatsCurrent" t SET rating = NULL
FROM "LinkedAccount" a WHERE a.id = t."linkedAccountId" AND a.platform = 'codechef' AND t.rating = 0;

UPDATE "DailyStat" t SET rating = NULL
FROM "LinkedAccount" a WHERE a.id = t."linkedAccountId" AND a.platform = 'codechef' AND t.rating = 0;

UPDATE "PlatformSnapshot" t SET rating = NULL
FROM "LinkedAccount" a WHERE a.id = t."linkedAccountId" AND a.platform = 'codechef' AND t.rating = 0;
