-- getPlatformLeaderboard('codeforces', page, 50, batch, branch) (leaderboard.service.ts). Exact SQL, parameters inlined. With batch+branch filters.
SELECT
  u.id as "userId",
  u.name,
  u."avatarUrl",
  ps.rating,
  ps."problemsSolved",
  ps."rankTitle",
  a.username as "handle",
  RANK() OVER (ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST) AS rnk
FROM "LinkedAccount" a
JOIN "User" u ON u.id = a."userId"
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
WHERE a.platform = 'codeforces'
  AND u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
  AND u.batch = '{{BATCH}}'
  AND u.branch = '{{BRANCH}}'
ORDER BY ps.rating DESC NULLS LAST, ps."problemsSolved" DESC NULLS LAST
OFFSET 0
LIMIT 50;
