import { fetchLeetCodeProfile } from "../services/leetcode.service.js";
import { leetcodeContests, leetcodeTags } from "../services/platformHistory.js";
import type { PlatformAdapter } from "./types.js";

type Profile = Awaited<ReturnType<typeof fetchLeetCodeProfile>>;

export const leetcodeAdapter: PlatformAdapter<Profile> = {
  name: "leetcode",
  fetchProfile: (username, includeHistory) => includeHistory ? fetchLeetCodeProfile(username, true) : fetchLeetCodeProfile(username),
  toStats: (data) => {
    let calendar: unknown = data.submissionCalendar;
    if (typeof calendar === "string") {
      try {
        calendar = JSON.parse(calendar);
      } catch {
        calendar = {};
      }
    }
    const history = data.raw?.userContestRankingHistory;
    const topics = data.raw?.matchedUser?.tagProblemCounts;
    return {
      easy: data.easySolved, medium: data.mediumSolved, hard: data.hardSolved,
      globalRank: data.globalRanking ?? undefined,
      contests: Array.isArray(history) ? leetcodeContests(history) : undefined,
      tags: topics && typeof topics === "object" ? leetcodeTags(topics) : undefined,
      rating: data.rating ?? null,
      rankTitle: null,
      problemsSolved: data.totalSolved ?? null,
      rawData: data.raw,
      calendar: calendar ? (calendar as Record<string, number>) : undefined,
    };
  },
};
