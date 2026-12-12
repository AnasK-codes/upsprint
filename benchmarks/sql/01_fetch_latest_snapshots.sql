-- Current stats for the global rebuild, including the indexed legacy fallback.
SELECT ps.rating, a.platform, a."userId"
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
  ) ps ON current_stats."linkedAccountId" IS NOT NULL OR legacy.snapshot_id IS NOT NULL;
