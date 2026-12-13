import type { Redis } from "ioredis";
import { getConnectedRedis } from "../config/redis.js";
import { memberId, memberKey, type Cursor, type Slot, type SlotPage } from "./boards.js";
import { fetchBoardProfiles, type BoardProfile } from "./profiles.js";

export const versionKey = (version: string, name: string) => `lb:${version}:${name}`;
export const versionProfiles = (version: string) => versionKey(version, "profiles");
export const versionMembership = (version: string) => versionKey(version, "membership");

export const ACTIVE_LEADERBOARD_VERSION = "lb:verified:active";

export async function activeLeaderboardVersion(redis: Redis) {
  const active = await redis.get(ACTIVE_LEADERBOARD_VERSION);
  if (!active) return null;
  // A Redis reset or an evicted read model has a distinct failure mode from an empty board.
  if (!await redis.exists(versionKey(active, "ready"))) return null;
  return active;
}

// Evaluate positions and competition ranks in the same Redis snapshot. Ranking
// by position alone would assign different ranks to users with tied scores.
const readWindow = `
local key = KEYS[1]
local offset = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local target = ARGV[3]
local mode = ARGV[4]
local position = false
if target ~= "" then position = redis.call('ZREVRANK', key, target) end

if mode == "cursor" and position then offset = position + 1 end
if mode == "around" then
  if not position then return {0} end
  offset = math.max(0, position - limit)
  limit = position + limit - offset + 1
end
if mode == "rank" then
  if not position then return {0} end
  local score = redis.call('ZSCORE', key, target)
  return {0, target, score, redis.call('ZCOUNT', key, '(' .. score, '+inf') + 1, position + 1}
end

local values = redis.call('ZREVRANGE', key, offset, offset + limit, 'WITHSCORES')
local result = {#values > 2 * limit and 1 or 0}
local ranks = {}
for i = 1, math.min(#values, 2 * limit), 2 do
  local score = values[i + 1]
  if not ranks[score] then ranks[score] = redis.call('ZCOUNT', key, '(' .. score, '+inf') + 1 end
  result[#result + 1] = values[i]
  result[#result + 1] = score
  result[#result + 1] = ranks[score]
  result[#result + 1] = offset + (i + 1) / 2
end
return result
`;

export class RedisLeaderboardStore {
  constructor(private redis: Redis, readonly version: string) {}

  private async read(key: string, offset: number, limit: number, mode: string, userId?: number): Promise<SlotPage> {
    const result = await this.redis.eval(readWindow, 1, versionKey(this.version, key),
      offset, limit, userId === undefined ? "" : memberKey(userId), mode) as Array<string | number>;
    const rows: Slot[] = [];
    for (let i = 1; i < result.length; i += 4) {
      rows.push({
        id: memberId(String(result[i])), points: Number(result[i + 1]),
        rank: Number(result[i + 2]), position: Number(result[i + 3]),
      });
    }
    return { rows, hasMore: result[0] === 1 };
  }

  getPage(key: string, page: number, limit: number, cursor?: Cursor) {
    return this.read(key, cursor ? cursor.position - 1 : (page - 1) * limit,
      limit, cursor ? "cursor" : "page", cursor?.id);
  }

  async getRank(key: string, userId: number) {
    return (await this.read(key, 0, 1, "rank", userId)).rows[0] ?? null;
  }

  async getAround(key: string, userId: number, size: number) {
    return (await this.read(key, 0, size, "around", userId)).rows;
  }

  async profiles(ids: number[]): Promise<Map<number, BoardProfile>> {
    if (!ids.length) return new Map();
    const values = await this.redis.hmget(versionProfiles(this.version), ...ids.map(String));
    const profiles = new Map<number, BoardProfile>();
    const missing: number[] = [];
    values.forEach((value, i) => {
      if (value) profiles.set(ids[i], JSON.parse(value) as BoardProfile);
      else missing.push(ids[i]);
    });
    if (missing.length) {
      // Never write these fallback reads into the projection. A concurrent update
      // may have removed a user from a board or changed their name.
      for (const profile of await fetchBoardProfiles(missing)) profiles.set(profile.id, profile);
    }
    return profiles;
  }
}

export async function redisLeaderboardStore() {
  const redis = await getConnectedRedis();
  const version = await activeLeaderboardVersion(redis);
  return version ? new RedisLeaderboardStore(redis, version) : null;
}
