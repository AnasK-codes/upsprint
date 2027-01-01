import prisma from "../config/db.js";
import { boardKey, decodeCursor, encodeCursor, InvalidLeaderboardCursor, liveGroupMetric,
  scoreFromPoints, usesRedisLeaderboard, type Board, type Slot } from "./boards.js";
import { cachedPage } from "./cache.js";
import { fetchBoardProfiles, type BoardProfile } from "./profiles.js";
import { redisLeaderboardStore, type RedisLeaderboardStore } from "./redisStore.js";
import { sqlAround, sqlPage, sqlRank } from "./sqlStore.js";
import logger from "../utils/logger.js";

function present(board: Board, slot: Slot, profile: BoardProfile) {
  const { rank, position } = slot;
  const { id, name, avatarUrl } = profile;
  const user = { id, name, avatarUrl };
  if (board.kind === "global") {
    return { id: profile.leaderboard?.id ?? id, userId: id, rank, position,
      // The home page marks which platforms each coder has linked.
      user: { ...user, platforms: profile.accounts.map(({ platform }) => platform) },
      score: profile.leaderboard?.score ?? scoreFromPoints(slot.points),
      scoreType: "normalized", updatedAt: profile.leaderboard?.updatedAt };
  }
  if (board.kind === "group") {
    const score = board.metric === "score" ? profile.leaderboard?.score ?? scoreFromPoints(slot.points) : slot.points;
    return { id, rank, position, score, user: { ...user, name: name || "Anonymous" },
      currentStreak: board.metric === "leetcode_streak" ? score : undefined };
  }
  const account = profile.accounts.find((a) => a.platform === board.platform &&
    (board.kind !== "streak" || a.totalActiveDays > 0));
  if (board.kind === "platform") {
    return { id, rank, position, score: account?.stats?.rating ?? 0, scoreType: board.platform,
      user: { ...user, name: name || account?.username || "Unknown", handle: account?.username },
      meta: { rankTitle: account?.stats?.rankTitle ?? null, problemsSolved: account?.stats?.problemsSolved ?? null } };
  }
  return { id, rank, position, user,
    currentStreak: board.platform === "all" ? profile.combinedStreak : account?.currentStreak ?? 0,
    totalActiveDays: board.platform === "all" ? profile.combinedActiveDays : account?.totalActiveDays ?? 0,
    lastActivityDate: board.platform === "all" ? profile.combinedLastActivityDate : account?.lastActivityDate };
}

async function profilesFor(ids: number[], store?: RedisLeaderboardStore) {
  if (store) return store.profiles(ids);
  return new Map((await fetchBoardProfiles(ids)).map((profile) => [profile.id, profile]));
}

async function hydrate(board: Board, rows: Slot[], store?: RedisLeaderboardStore) {
  if (board.kind === "group" && liveGroupMetric(board.metric)) {
    return rows.map(({ id, rank, position, points, display }) => ({
      id, rank, position, score: points, user: { id, name: display?.name || "Anonymous", avatarUrl: display?.avatarUrl ?? null },
    }));
  }
  const ids = rows.map((row) => row.id);
  const profiles = await profilesFor(ids, store);
  return rows.flatMap((row) => {
    const profile = profiles.get(row.id);
    if (!profile) return [];
    const visible = board.kind === "group"
      ? profile.groups.some(({ groupId }) => board.groupId === groupId)
      : profile.leaderboardVisibility === "GLOBAL_AND_GROUPS";
    return visible ? [present(board, row, profile)] : [];
  });
}

async function currentlyVisible(board: Board, userIds: number[]) {
  if (!userIds.length) return true;
  // Check current privacy and membership even when a projection or cached page lags behind a commit.
  const count = board.kind === "group"
    ? await prisma.groupMember.count({ where: { groupId: board.groupId, userId: { in: userIds } } })
    : await prisma.user.count({ where: { id: { in: userIds }, leaderboardVisibility: "GLOBAL_AND_GROUPS" } });
  return count === userIds.length;
}

async function read<T>(board: Board, load: (store?: RedisLeaderboardStore, fresh?: boolean) => Promise<T>) {
  // SQL ranks are updated in the ownership transaction. Until the worker has caught up,
  // skip both Redis ranks and cached SQL pages so every user's position is correct.
  if (process.env.REDIS_URL && await prisma.user.findFirst({
    where: { ownershipProjection: { not: null } }, select: { id: true },
  })) return load(undefined, true);
  if (usesRedisLeaderboard() && !(board.kind === "group" && liveGroupMetric(board.metric))) {
    try {
      const store = await redisLeaderboardStore();
      if (store) return await load(store);
    } catch (error) {
      if (error instanceof InvalidLeaderboardCursor) throw error;
      logger.warn("Redis leaderboard read failed. Serving from PostgreSQL", { error });
    }
  }
  return load();
}

export const LeaderboardService = {
  getPage(board: Board, page: number, limit: number, cursor?: string, bypass = false) {
    const key = boardKey(board);
    return read(board, async (store, fresh) => {
      const version = store?.version ?? "sql-tiebreak";
      const anchor = cursor ? decodeCursor(cursor, key, version) : undefined;
      const scope = JSON.stringify([version, key, page, limit, cursor ?? null]);
      const load = async (source?: RedisLeaderboardStore) => {
        const result = source ? await source.getPage(key, page, limit, anchor) : await sqlPage(board, page, limit, anchor);
        const data = await hydrate(board, result.rows, source);
        const last = result.rows.at(-1);
        const nextCursor = result.hasMore && last ? encodeCursor({
          id: last.id, points: last.points, position: last.position, board: key, version,
        }) : null;
        return { page, limit, data, nextCursor };
      };
      const result = await cachedPage(scope, () => load(store), bypass || fresh);
      if ((store || (!bypass && process.env.REDIS_URL)) &&
          !await currentlyVisible(board, result.data.map((entry) => entry.user.id))) return load();
      return result;
    });
  },

  getRank(board: Board, userId: number) {
    return read(board, async (store) => {
      const slot = store ? await store.getRank(boardKey(board), userId) : await sqlRank(board, userId);
      if (!slot || (store && !await currentlyVisible(board, [userId]))) return null;
      return (await hydrate(board, [slot], store))[0] ?? null;
    });
  },

  getAround(board: Board, userId: number, size: number) {
    return read(board, async (store) => {
      const rows = store ? await store.getAround(boardKey(board), userId, size) : await sqlAround(board, userId, size);
      if (store && !await currentlyVisible(board, rows.map((row) => row.id))) {
        return hydrate(board, await sqlAround(board, userId, size));
      }
      return hydrate(board, rows, store);
    });
  },
};
