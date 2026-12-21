import { createHmac, timingSafeEqual } from "node:crypto";
import type { PlatformName } from "../platforms/types.js";

export type Filters = { batch?: string; branch?: string };
export type GroupMetric = "score" | "activity_7d" | "activity_today" | "leetcode_streak" | "total_solved" | "contest_rating";
export type Board =
  | ({ kind: "global" } & Filters)
  | ({ kind: "platform"; platform: PlatformName } & Filters)
  | ({ kind: "streak"; platform: PlatformName | "all" } & Filters)
  | { kind: "group"; groupId: number; metric: GroupMetric };

export type Slot = {
  id: number;
  points: number;
  rank: number;
  position: number;
  display?: { name: string | null; avatarUrl: string | null };
};
export type SlotPage = { rows: Slot[]; hasMore: boolean };
export type Cursor = { version: string; board: string; id: number; points: number; position: number };

export const GLOBAL_SCALE = 420;
export const SOLVED_STRIDE = 2 ** 31 + 1;
export const MIN_RATING = -1_000_000;
export const MAX_RATING = 1_000_000;
const MAX_ID = 2 ** 31 - 1;

export const wantsRedisLeaderboard = () => process.env.LEADERBOARD_BACKEND === "redis";
export const usesRedisLeaderboard = () => wantsRedisLeaderboard() && Boolean(process.env.REDIS_URL);
export const liveGroupMetric = (metric: GroupMetric) => metric === "activity_today" || metric === "activity_7d";

export function boardKey(board: Board) {
  if (board.kind === "group") return `group:${board.groupId}:${board.metric}`;
  const stem = board.kind === "global" ? "global" : `${board.kind}:${board.platform}`;
  return stem + (board.batch ? `:batch:${board.batch}` : "") + (board.branch ? `:branch:${board.branch}` : "");
}

export function filteredBoards(board: Exclude<Board, { kind: "group" }>, batch: string | null, branch: string | null) {
  const keys = [board];
  if (batch) keys.push({ ...board, batch });
  if (branch) keys.push({ ...board, branch });
  if (batch && branch) keys.push({ ...board, batch, branch });
  return keys.map(boardKey);
}

export const memberKey = (id: number) => String(MAX_ID - id).padStart(10, "0");
export const memberId = (member: string) => MAX_ID - Number(member);
// Score boards pack the tie-breaker (problems solved) under the score, so that SQL and Redis order
// equal scores the same way. Both fields stay inside the exact integer range of a double.
export const TIE_STRIDE = 2 ** 24;
export const globalPoints = (score: number, solved = 0) =>
  Math.round(score * GLOBAL_SCALE) * TIE_STRIDE + Math.max(0, Math.min(TIE_STRIDE - 1, solved));
export const scoreFromPoints = (points: number) => Math.floor(points / TIE_STRIDE) / GLOBAL_SCALE;

// NULL sorts below the valid values in each component. Both packed fields fit
// in the exact integer range of an IEEE-754 double.
export function platformPoints(rating: number | null, solved: number | null) {
  const primary = rating === null ? 0 : Math.max(MIN_RATING, Math.min(MAX_RATING, rating)) - MIN_RATING + 1;
  return primary * SOLVED_STRIDE + (solved === null ? 0 : Math.max(0, solved) + 1);
}

export function streakPoints(streak: number, days: number) {
  return Math.max(0, Math.min(2 ** 21 - 1, streak)) * SOLVED_STRIDE + Math.max(0, days);
}

function signature(body: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required for leaderboard cursors");
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export class InvalidLeaderboardCursor extends Error {}

export function encodeCursor(value: Cursor) {
  const body = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${body}.${signature(body)}`;
}

export function decodeCursor(value: string, key: string, version: string): Cursor {
  try {
    const [body, tag, extra] = value.split(".");
    const expected = signature(body);
    if (!tag || extra !== undefined || tag.length !== expected.length ||
        !timingSafeEqual(Buffer.from(tag), Buffer.from(expected))) throw new Error();
    const record = JSON.parse(Buffer.from(body, "base64url").toString()) as Cursor;
    if (record.board !== key || record.version !== version ||
        !Number.isSafeInteger(record.id) || record.id < 1 ||
        !Number.isSafeInteger(record.points) || !Number.isSafeInteger(record.position) || record.position < 1) {
      throw new Error();
    }
    return record;
  } catch {
    throw new InvalidLeaderboardCursor("This leaderboard cursor has expired. Refresh the first page.");
  }
}
