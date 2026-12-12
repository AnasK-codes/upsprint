import { isPlatform } from "../platforms/index.js";
import type { Filters } from "../leaderboard/boards.js";
import { LeaderboardService } from "../leaderboard/service.js";

/**
 * Normalizes a platform-specific rating to a 0-1 scale.
 * 
 * Logic:
 * - Codeforces: Max ~4000 (Grandmaster+)
 * - CodeChef: Max ~3500
 * - LeetCode: Max ~3000
 * 
 * We clamp the result to 1.0 to prevent outlier outliers from skewing the scale excessively.
 * @param platform - The platform name (case-insensitive)
 * @param ratingValue - The raw rating from the platform
 */
export function normalizeRating(platform: string, ratingValue: number): number {
  let max = 3000;
  if (platform.toLowerCase() === "codeforces") max = 4000;
  else if (platform.toLowerCase() === "codechef") max = 3500;

  if (!ratingValue) return 0;
  return Math.min(1, ratingValue / max);
}

export function computeScore(platform: string, ratingValue: number | null | undefined, weight = 1) {
  const rating = ratingValue ?? 0;
  const normalized = normalizeRating(platform, rating);
  return normalized * weight * 1000;
}

export async function getPlatformLeaderboard(platform: string, page = 1, limit = 50, filters?: Filters) {
  const name = platform.toLowerCase();
  if (!isPlatform(name)) return [];
  return (await LeaderboardService.getPage({ kind: "platform", platform: name, ...filters }, page, limit)).data;
}

export async function getDailyActivityLeaderboard(
  page = 1, limit = 50, filters?: Filters & { platform?: string },
) {
  const name = filters?.platform?.toLowerCase() ?? "leetcode";
  if (name !== "all" && !isPlatform(name)) return [];
  const { batch, branch } = filters ?? {};
  return (await LeaderboardService.getPage({ kind: "streak", platform: name, batch, branch }, page, limit)).data;
}
