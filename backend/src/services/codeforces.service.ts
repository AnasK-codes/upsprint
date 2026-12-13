import axios from "axios";
import { setTimeout as wait } from "node:timers/promises";
import { observePlatformRequest } from "../utils/metrics.js";
import { getConnectedRedis } from "../config/redis.js";
import logger from "../utils/logger.js";
import { platformRequestConfig } from "../utils/http.js";
import { optionalInteger, unixDate } from "./platformHistory.js";
import type { ContestStats } from "../platforms/types.js";

interface CodeforcesUser {
  handle: string;
  firstName?: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
}

interface RatingChange {
  contestId: number;
  contestName: string;
  ratingUpdateTimeSeconds: number;
  rank: number;
  oldRating: number;
  newRating: number;
}

export interface CodeforcesSubmission {
  id: number;
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: number; problemsetName?: string; index: string; name: string; tags?: string[] };
}

let nextRequestAt = 0;

async function reserveRequest(deadline: number) {
  const spacing = 2_050;
  if (process.env.REDIS_URL) {
    try {
      const redis = await getConnectedRedis();
      while (Date.now() < deadline) {
        if (await redis.set("upsprint:codeforces:request-pacing", "1", "PX", spacing, "NX")) return;
        const delay = Math.max(50, await redis.pttl("upsprint:codeforces:request-pacing"));
        if (Date.now() + delay >= deadline) break;
        await wait(delay);
      }
      throw new Error("Codeforces request pacing deadline reached");
    } catch (error) {
      if (error instanceof Error && error.message === "Codeforces request pacing deadline reached") throw error;
      logger.warn("Codeforces shared pacing unavailable", { error });
    }
  }

  const now = Date.now();
  const delay = Math.max(0, nextRequestAt - now);
  if (now + delay >= deadline) throw new Error("Codeforces request pacing deadline reached");
  nextRequestAt = now + delay + spacing;
  if (delay) await wait(delay);
}

async function callCodeforces<T>(path: string): Promise<T> {
  const base = process.env.CODEFORCES_BASE_URL ?? "https://codeforces.com";
  const config = { ...platformRequestConfig };
  // The public API allows one call per two seconds. Local mocks are unpaced.
  if (new URL(base).hostname === "codeforces.com" && process.env.NODE_ENV !== "test") {
    const deadline = Date.now() + config.timeout;
    await reserveRequest(deadline);
    config.timeout = Math.max(1, deadline - Date.now());
  }
  return observePlatformRequest("codeforces", async () => {
    try {
      const response = await axios.get(`${base}${path}`, config);
      if (response.data.status === "FAILED") throw new Error(response.data.comment || "Codeforces request failed");
      return response.data.result as T;
    } catch (error) {
      if (axios.isAxiosError(error) && /call limit/i.test(String(error.response?.data?.comment))) {
        throw new Error("Codeforces API call limit reached", { cause: error });
      }
      throw error;
    }
  });
}

export const fetchCodeforcesUsers = (handles: string[]) =>
  callCodeforces<CodeforcesUser[]>(`/api/user.info?handles=${handles.map(encodeURIComponent).join(";")}`);

export const fetchCodeforcesUser = async (handle: string, currentHandleOnly = false) => {
  const users = currentHandleOnly
    ? await callCodeforces<CodeforcesUser[]>(`/api/user.info?handles=${encodeURIComponent(handle)}&checkHistoricHandles=false&locale=en`)
    : await fetchCodeforcesUsers([handle]);
  const [user] = users;
  if (!user) throw new Error("User not found");
  return user;
};

export async function fetchCodeforcesContests(handle: string): Promise<ContestStats[]> {
  const rows = await callCodeforces<RatingChange[]>(`/api/user.rating?handle=${encodeURIComponent(handle)}`);
  return rows.flatMap((row) => {
    const date = unixDate(row.ratingUpdateTimeSeconds);
    if (!date || !row.contestId) return [];
    return [{
      platform: "codeforces", contestId: String(row.contestId), contestName: row.contestName,
      date, rank: optionalInteger(row.rank), oldRating: optionalInteger(row.oldRating), newRating: optionalInteger(row.newRating),
    }];
  });
}

export const fetchCodeforcesSubmissions = (handle: string, from: number, count: number) =>
  callCodeforces<CodeforcesSubmission[]>(`/api/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${count}`);
