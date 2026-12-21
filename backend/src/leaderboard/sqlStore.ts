import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { eligibleAccount } from "./eligibility.js";
import { currentStatsJoin } from "../services/platformStatsRead.js";
import { GLOBAL_SCALE, MAX_RATING, MIN_RATING, SOLVED_STRIDE, TIE_STRIDE, liveGroupMetric, type Board, type Cursor, type Slot } from "./boards.js";

const globalScore = Prisma.sql`
  round(COALESCE(l.score, 0) * ${GLOBAL_SCALE})::bigint * ${TIE_STRIDE}::bigint + LEAST(${TIE_STRIDE - 1}::bigint, solved.total)`;
/** Tie-breaker for equal scores: problems solved across the user's verified accounts. */
const solvedJoin = Prisma.sql`
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(GREATEST(0, ps."problemsSolved")), 0)::bigint AS total
    FROM "LinkedAccount" a ${currentStatsJoin} WHERE a."userId" = u.id AND ${eligibleAccount("a")}
  ) solved`;
const platformScore = Prisma.sql`
  (CASE WHEN ps.rating IS NULL THEN 0 ELSE LEAST(${MAX_RATING}::bigint, GREATEST(${MIN_RATING}::bigint, ps.rating))
    - ${MIN_RATING}::bigint + 1 END * ${SOLVED_STRIDE}::bigint)
  + CASE WHEN ps."problemsSolved" IS NULL THEN 0 ELSE GREATEST(0, ps."problemsSolved"::bigint) + 1 END
`;
const streak = (score: Prisma.Sql, days: Prisma.Sql) => Prisma.sql`
  LEAST(2097151, GREATEST(0, ${score}))::bigint * ${SOLVED_STRIDE}::bigint + GREATEST(0, ${days})
`;

function groupScores(board: Extract<Board, { kind: "group" }>) {
  const members = Prisma.sql`FROM "GroupMember" gm JOIN "User" u ON u.id = gm."userId"`;
  const group = Prisma.sql`WHERE gm."groupId" = ${board.groupId}`;
  const hasVerified = Prisma.sql`EXISTS (SELECT 1 FROM "LinkedAccount" a WHERE a."userId" = u.id AND ${eligibleAccount("a")})`;
  if (board.metric === "score") {
    return Prisma.sql`SELECT u.id, ${globalScore} AS points ${members}
      LEFT JOIN "Leaderboard" l ON l."userId" = u.id ${solvedJoin} ${group} AND ${hasVerified}`;
  }
  if (board.metric === "activity_today" || board.metric === "activity_7d") {
    const days = board.metric === "activity_today" ? 0 : 6;
    const today = Prisma.sql`timezone(u.timezone, ${new Date().toISOString()}::timestamptz)::date`;
    return Prisma.sql`SELECT u.id, COALESCE(sum(d.count), 0) AS points ${members}
      JOIN "LinkedAccount" a ON a."userId" = u.id AND ${eligibleAccount("a")}
      LEFT JOIN "DailyActivity" d ON d."linkedAccountId" = a.id
        AND d.date >= ${today} - ${days}::int AND d.date < ${today} + 1
      ${group} GROUP BY u.id`;
  }
  const value = board.metric === "leetcode_streak" ? Prisma.sql`lc."currentStreak"`
    : board.metric === "total_solved" ? Prisma.sql`ps."problemsSolved"` : Prisma.sql`ps.rating`;
  return Prisma.sql`SELECT u.id, COALESCE(${value}, 0) AS points ${members}
    JOIN LATERAL (
      SELECT * FROM "LinkedAccount" ac WHERE ac."userId" = u.id AND ac.platform = 'leetcode' AND ${eligibleAccount("ac")} ORDER BY id LIMIT 1
    ) lc ON true
    ${board.metric === "leetcode_streak" ? Prisma.empty : Prisma.sql`
      LEFT JOIN LATERAL (
        SELECT ps.* FROM "LinkedAccount" a ${currentStatsJoin} WHERE a.id = lc.id
      ) ps ON true
    `}
    ${group}`;
}

function candidates(board: Board) {
  if (board.kind === "group") return groupScores(board);
  const visible = Prisma.sql`WHERE u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
    ${board.batch ? Prisma.sql`AND u.batch = ${board.batch}` : Prisma.empty}
    ${board.branch ? Prisma.sql`AND u.branch = ${board.branch}` : Prisma.empty}`;
  if (board.kind === "global") {
    return Prisma.sql`SELECT u.id, ${globalScore} AS points
      FROM "Leaderboard" l JOIN "User" u ON u.id = l."userId" ${solvedJoin} ${visible}`;
  }
  if (board.kind === "streak" && board.platform === "all") {
    return Prisma.sql`SELECT u.id, ${streak(Prisma.sql`u."combinedStreak"`, Prisma.sql`u."combinedActiveDays"`)} AS points
      FROM "User" u ${visible} AND u."combinedActiveDays" > 0`;
  }
  const platform = board.kind === "platform";
  const value = platform ? platformScore : streak(Prisma.sql`a."currentStreak"`, Prisma.sql`a."totalActiveDays"`);
  return Prisma.sql`SELECT DISTINCT ON (u.id) u.id, ${value} AS points
    FROM "LinkedAccount" a JOIN "User" u ON u.id = a."userId"
    ${platform ? currentStatsJoin : Prisma.empty}
    ${visible} AND a.platform = ${board.platform} AND ${eligibleAccount("a")}
    ${platform ? Prisma.empty : Prisma.sql`AND a."totalActiveDays" > 0`}
    ORDER BY u.id, a.id`;
}

function ranked(board: Board) {
  return Prisma.sql`WITH candidates AS (${candidates(board)}), ranked AS (
    SELECT id, points, row_number() OVER (ORDER BY points DESC, id)::int AS rank,
      row_number() OVER (ORDER BY points DESC, id)::int AS position
    FROM candidates
  )`;
}

function selectRows(board: Board) {
  if (board.kind === "group" && liveGroupMetric(board.metric)) {
    return Prisma.sql`SELECT r.*, json_build_object('name', u.name, 'avatarUrl', u."avatarUrl") AS display
      FROM ranked r JOIN "User" u ON u.id = r.id`;
  }
  return Prisma.sql`SELECT r.* FROM ranked r`;
}

type Row = Omit<Slot, "points"> & { points: number | bigint };
const slots = (rows: Row[]) => rows.map((row) => ({ ...row, points: Number(row.points) }));

export async function sqlPage(board: Board, page: number, limit: number, cursor?: Cursor) {
  const filter = cursor ? Prisma.sql`WHERE r.points < ${cursor.points} OR (r.points = ${cursor.points} AND r.id > ${cursor.id})` : Prisma.empty;
  const offset = cursor ? 0 : (page - 1) * limit;
  const rows = await prisma.$queryRaw<Row[]>`
    ${ranked(board)} ${selectRows(board)} ${filter} ORDER BY r.position OFFSET ${offset} LIMIT ${limit + 1}
  `;
  return { rows: slots(rows.slice(0, limit)), hasMore: rows.length > limit };
}

export async function sqlRank(board: Board, userId: number) {
  const rows = await prisma.$queryRaw<Row[]>`${ranked(board)} ${selectRows(board)} WHERE r.id = ${userId}`;
  return slots(rows)[0] ?? null;
}

export async function sqlAround(board: Board, userId: number, size: number) {
  const rows = await prisma.$queryRaw<Row[]>`
    ${ranked(board)}, target AS (SELECT position FROM ranked WHERE id = ${userId})
    ${selectRows(board)} CROSS JOIN target WHERE r.position BETWEEN target.position - ${size} AND target.position + ${size}
    ORDER BY r.position
  `;
  return slots(rows);
}
