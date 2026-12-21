import type { Prisma } from "@prisma/client";
import { Counter, Histogram } from "prom-client";
import type { ChainableCommander } from "ioredis";
import prisma from "../config/db.js";
import { getConnectedRedis } from "../config/redis.js";
import { isPlatform } from "../platforms/index.js";
import { registry } from "../utils/metrics.js";
import { globalPoints, platformPoints, streakPoints, filteredBoards, boardKey, memberKey, usesRedisLeaderboard } from "./boards.js";
import { readBoardProfiles, type BoardProfile } from "./profiles.js";
import { ACTIVE_LEADERBOARD_VERSION, activeLeaderboardVersion, versionKey, versionMembership, versionProfiles } from "./redisStore.js";
import { CACHE_REVISION } from "./cache.js";
import { publishBoardEvent, type BoardEvent } from "./events.js";
import { backboneEnabled, emitEvent } from "../events/outbox.js";

const duration = new Histogram({
  name: "upsprint_leaderboard_projection_duration_seconds",
  help: "Time to project an incremental change or rebuild a Redis leaderboard version",
  labelNames: ["operation"] as const, registers: [registry],
});
const drift = new Counter({
  name: "upsprint_leaderboard_drift_users_total",
  help: "Users with missing or different board scores detected by reconciliation",
  registers: [registry],
});
const boardDrift = new Counter({
  name: "upsprint_leaderboard_drift_boards_total",
  help: "Boards whose active Redis membership counts differ from PostgreSQL",
  registers: [registry],
});
const BUILD_TTL = 36 * 60 * 60;
const RETIRE_TTL = 60;
const LEGACY_ACTIVE_VERSION = "lb:verified:active";
const BATCH_SIZE = 250;


export function boardMembership(profile: BoardProfile) {
  const boards: Record<string, number> = {};
  const solved = profile.accounts.reduce((total, account) => total + (account.stats?.problemsSolved ?? 0), 0);
  if (profile.leaderboardVisibility === "GLOBAL_AND_GROUPS") {
    const add = (board: Parameters<typeof filteredBoards>[0], points: number) => {
      for (const key of filteredBoards(board, profile.batch, profile.branch)) {
        if (boards[key] === undefined) boards[key] = points;
      }
    };

    if (profile.leaderboard) add({ kind: "global" }, globalPoints(profile.leaderboard.score, solved));
    if (profile.combinedActiveDays > 0) {
      add({ kind: "streak", platform: "all" }, streakPoints(profile.combinedStreak, profile.combinedActiveDays));
    }
    for (const account of profile.accounts) {
      if (!isPlatform(account.platform)) continue;
      if (account.stats) add({ kind: "platform", platform: account.platform }, platformPoints(account.stats.rating, account.stats.problemsSolved));
      if (account.totalActiveDays > 0) {
        add({ kind: "streak", platform: account.platform }, streakPoints(account.currentStreak, account.totalActiveDays));
      }
    }
  }

  const leetcode = profile.accounts.find((account) => account.platform === "leetcode");
  if (!profile.accounts.length) return boards;
  for (const { groupId } of profile.groups) {
    boards[boardKey({ kind: "group", groupId, metric: "score" })] = globalPoints(profile.leaderboard?.score ?? 0, solved);
    if (!leetcode) continue;
    boards[boardKey({ kind: "group", groupId, metric: "leetcode_streak" })] = leetcode?.currentStreak ?? 0;
    boards[boardKey({ kind: "group", groupId, metric: "total_solved" })] = leetcode?.stats?.problemsSolved ?? 0;
    boards[boardKey({ kind: "group", groupId, metric: "contest_rating" })] = leetcode?.stats?.rating ?? 0;
  }
  return boards;
}

async function execute(pipe: ChainableCommander) {
  const results = await pipe.exec();
  if (!results) throw new Error("Redis projection transaction did not commit");
  for (const [error] of results) if (error) throw error;
  return results.map(([, value]) => value);
}

function write(
  pipe: ChainableCommander, version: string, id: number, profile: BoardProfile | undefined,
  before: Record<string, number>, after: Record<string, number>,
) {
  const userId = String(id);
  const membership = versionMembership(version);
  const profiles = versionProfiles(version);
  const keys = versionKey(version, "keys");
  for (const key of Object.keys(before)) {
    if (!(key in after)) pipe.zrem(versionKey(version, key), memberKey(id));
  }
  for (const [key, points] of Object.entries(after)) {
    pipe.zadd(versionKey(version, key), points, memberKey(id));
  }
  if (profile && Object.keys(after).length) {
    pipe.hset(membership, userId, JSON.stringify(after)).hset(profiles, userId, JSON.stringify(profile));
    pipe.sadd(keys, membership, profiles, ...Object.keys(after).map((key) => versionKey(version, key)));
  } else {
    pipe.hdel(membership, userId).hdel(profiles, userId);
  }
}

async function projectionLock<T>(run: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(43214323)`;
    return run(tx);
  }, { maxWait: 10_000, timeout: 600_000 });
}

function parseMembership(value: string | null): Record<string, number> {
  return value ? JSON.parse(value) : {};
}

/** Only the global and group score boards are announced, and only when the rank moved. */
async function announceRankChanges(userId: number, events: Iterable<Extract<BoardEvent, { type: "rank" }>>) {
  const moves: Array<{ board: string; before: number | null; after: number | null }> = [];
  for (const event of events) {
    for (const [board, { before, after }] of Object.entries(event.changes)) {
      if (before !== after && (board === "global" || (board.startsWith("group:") && board.endsWith(":score")))) moves.push({ board, before, after });
    }
  }
  if (!moves.length) return;
  await prisma.$transaction(async (tx) => { for (const move of moves) await emitEvent(tx, "rank.changed", userId, move); });
}

export async function projectLeaderboardUser(userId: number) {
  if (!usesRedisLeaderboard()) return;
  const finish = duration.startTimer({ operation: "user" });
  try {
    await projectionLock(async (tx) => {
      const redis = await getConnectedRedis();
      const version = await activeLeaderboardVersion(redis);
      if (!version) return; // The next rebuild reads the durable configuration.
      const previous = parseMembership(await redis.hget(versionMembership(version), String(userId)));
      const [profile] = await readBoardProfiles(tx, { id: userId }, 1);
      const updated = profile ? boardMembership(profile) : {};
      const keys = [...new Set([...Object.keys(previous), ...Object.keys(updated)])];

      if (!keys.length && !profile?.groups.length) return;
      const changed = keys.filter((key) => previous[key] !== updated[key]);
      const priorRanks = redis.pipeline();
      for (const key of changed) {
        if (previous[key] !== undefined) priorRanks.zrevrank(versionKey(version, key), memberKey(userId));
      }
      const prior = changed.some((key) => previous[key] !== undefined) ? await execute(priorRanks) : [];
      const transaction = redis.multi();
      write(transaction, version, userId, profile, previous, updated);
      transaction.incr(CACHE_REVISION);
      await execute(transaction);

      const newRanks = redis.pipeline();
      for (const key of changed) {
        if (updated[key] !== undefined) newRanks.zrevrank(versionKey(version, key), memberKey(userId));
      }
      const ranks = changed.some((key) => updated[key] !== undefined) ? await execute(newRanks) : [];
      const events = new Map<string, Extract<BoardEvent, { type: "rank" }>>();
      let priorIndex = 0;
      let newIndex = 0;
      for (const key of changed) {
        const before = previous[key] === undefined ? null : Number(prior[priorIndex++]) + 1;
        const after = updated[key] === undefined ? null : Number(ranks[newIndex++]) + 1;
        // Send an invalidation even if the rank is unchanged but its score changed.
        const family = key.startsWith("group:") ? key.split(":").slice(0, 2).join(":") : key.split(":")[0];
        const event = events.get(family) ?? { type: "rank", family, userId, name: key.startsWith("group:") || profile?.leaderboardVisibility === "GLOBAL_AND_GROUPS" ? profile?.name ?? null : null, changes: {} };
        event.changes[key] = { before, after };
        events.set(family, event);
      }
      for (const event of events.values()) await publishBoardEvent(redis, event);
      if (backboneEnabled()) await announceRankChanges(userId, events.values());
      if (changed.length === 0) await publishBoardEvent(redis, { type: "refresh", family: "all" });
    });
  } finally {
    finish();
  }
}

/** Hold the projection lock during the build. PostgreSQL writes and old-version reads continue. */
export async function reconcileRedisLeaderboard() {
  if (!usesRedisLeaderboard()) return { version: null, users: 0, boards: 0, driftedUsers: 0, driftedBoards: 0 };
  const finish = duration.startTimer({ operation: "reconcile" });
  try {
    return await projectionLock(async () => {
      const redis = await getConnectedRedis();
      const previous = await activeLeaderboardVersion(redis);
      const version = String(await redis.incr("lb:next"));
      const registryKey = versionKey(version, "keys");
      const expected = new Map<string, number>();
      let driftedUsers = 0;

      const users = await prisma.$transaction(async (snapshot) => {
        let afterId = 0;
        let ranked = 0;
        for (;;) {
          const profiles = await readBoardProfiles(snapshot, { id: { gt: afterId } }, BATCH_SIZE);
          if (!profiles.length) break;
          afterId = profiles[profiles.length - 1].id;
          const before = previous
            ? await redis.hmget(versionMembership(previous), ...profiles.map(({ id }) => String(id)))
            : [];
          const pipe = redis.pipeline();
          const touched = new Set<string>();
          for (const [index, profile] of profiles.entries()) {
            const boards = boardMembership(profile);
            if (previous) {
              const old = parseMembership(before[index]);
              if (Object.keys(old).length !== Object.keys(boards).length ||
                  Object.entries(boards).some(([key, points]) => old[key] !== points)) driftedUsers++;
            }
            for (const key of Object.keys(boards)) {
              expected.set(key, (expected.get(key) ?? 0) + 1);
              touched.add(versionKey(version, key));
            }
            if (Object.keys(boards).length) {
              write(pipe, version, profile.id, profile, {}, boards);
              ranked++;
            }
          }
          if (touched.size) {
            for (const key of [...touched, registryKey, versionMembership(version), versionProfiles(version)]) {
              pipe.expire(key, BUILD_TTL);
            }
            await execute(pipe);
          }
        }
        return ranked;
      }, { isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 540_000 });

      const allKeys = [...expected.keys()];
      for (let i = 0; i < allKeys.length; i += 500) {
        const batch = allKeys.slice(i, i + 500);
        const checks = redis.pipeline();
        for (const board of batch) checks.zcard(versionKey(version, board));
        const counts = await execute(checks);
        for (const [index, board] of batch.entries()) {
          if (counts[index] !== expected.get(board)) throw new Error(`Leaderboard count mismatch for ${board}`);
        }
      }
      const [membershipSize, profileSize] = await Promise.all([
        redis.hlen(versionMembership(version)), redis.hlen(versionProfiles(version)),
      ]);
      if (membershipSize !== users || profileSize !== users) throw new Error("Leaderboard projection user count mismatch");
      const ready = versionKey(version, "ready");
      const keys = await redis.smembers(registryKey);
      const retiredVersion = previous ?? await redis.get(LEGACY_ACTIVE_VERSION);
      const retired = retiredVersion ? await redis.smembers(versionKey(retiredVersion, "keys")) : [];
      let driftedBoards = 0;
      if (previous) {
        const prefix = versionKey(previous, "");
        const known = new Set([...allKeys, ...retired.map((key) => key.slice(prefix.length))]);
        for (const internal of ["membership", "profiles"]) known.delete(internal);
        const boards = [...known];
        for (let i = 0; i < boards.length; i += 500) {
          const batch = boards.slice(i, i + 500);
          const active = redis.pipeline();
          for (const board of batch) active.zcard(versionKey(previous, board));
          const counts = await execute(active);
          driftedBoards += batch.filter((board, index) => counts[index] !== (expected.get(board) ?? 0)).length;
        }
      }
      const promote = redis.multi().set(ready, "1").set(ACTIVE_LEADERBOARD_VERSION, version).incr(CACHE_REVISION);
      for (const key of [...keys, registryKey]) promote.persist(key);
      if (retiredVersion) {
        for (const key of [...retired, versionKey(retiredVersion, "keys"), versionKey(retiredVersion, "ready")]) {
          promote.expire(key, RETIRE_TTL);
        }
      }
      promote.del(LEGACY_ACTIVE_VERSION);
      await execute(promote);
      if (driftedUsers) drift.inc(driftedUsers);
      if (driftedBoards) boardDrift.inc(driftedBoards);
      await publishBoardEvent(redis, { type: "refresh", family: "all" });
      return { version, users, boards: expected.size, driftedUsers, driftedBoards };
    });
  } finally {
    finish();
  }
}
