-- Group contest-rating lookup for the accounts selected by membership.
SELECT a.id, ps.rating, ps."problemsSolved"
FROM "LinkedAccount" a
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
WHERE a.platform = 'leetcode' AND a."userId" IN (SELECT "userId" FROM "GroupMember" WHERE "groupId" = {{G500}});
