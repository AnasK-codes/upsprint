import logger from "../utils/logger.js";
import axios from "axios";
import { observePlatformRequest } from "../utils/metrics.js";
import { HTTP_TIMEOUT_MS, USER_AGENT } from "../utils/http.js";

// Resolved per call so tests and benchmarks can point LEETCODE_BASE_URL at the mock server.
const leetcodeGraphqlUrl = () => `${process.env.LEETCODE_BASE_URL ?? "https://leetcode.com"}/graphql`;

export async function fetchLeetCodePublicSummary(username: string) {
  const { data } = await observePlatformRequest("leetcode", () => axios.post(leetcodeGraphqlUrl(), {
    query: `query OwnershipProfile($username: String!) {
      matchedUser(username: $username) { username profile { aboutMe } }
    }`,
    variables: { username },
  }, { timeout: HTTP_TIMEOUT_MS, headers: { "User-Agent": USER_AGENT } }));
  if (data.errors?.length || data.data?.matchedUser === undefined) throw new Error("LeetCode profile unavailable");
  const user = data.data.matchedUser;
  return user && { handle: user.username, field: user.profile?.aboutMe };
}

const profileQuery = (includeHistory: boolean) => `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      username
      submissionCalendar
      submitStats: submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
          submissions
        }
      }
      profile {
        ranking
      }
      ${includeHistory ? `tagProblemCounts {
        advanced { tagSlug problemsSolved }
        intermediate { tagSlug problemsSolved }
        fundamental { tagSlug problemsSolved }
      }` : ""}
    }
    userContestRanking(username: $username) {
      rating
      globalRanking
    }
    ${includeHistory ? `userContestRankingHistory(username: $username) {
      attended rating ranking contest { title startTime }
    }` : ""}
  }
`;

export const fetchLeetCodeProfile = async (username: string, includeHistory = false) => {
  try {
    const response = await observePlatformRequest("leetcode", () => axios.post(
      leetcodeGraphqlUrl(),
      {
        query: profileQuery(includeHistory),
        variables: { username },
      },
      {
        timeout: HTTP_TIMEOUT_MS,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
        },
      }
    ));

    if (response.data.errors) {
      throw new Error(response.data.errors[0].message);
    }

    const data = response.data.data;
    const matchedUser = data.matchedUser;
    const userContestRanking = data.userContestRanking;

    if (!matchedUser) {
      throw new Error("User not found");
    }

    const acSubmissionNum = matchedUser.submitStats.acSubmissionNum;
    const totalSolved = acSubmissionNum.find((item: any) => item.difficulty === "All").count;
    const easySolved = acSubmissionNum.find((item: any) => item.difficulty === "Easy").count;
    const mediumSolved = acSubmissionNum.find((item: any) => item.difficulty === "Medium").count;
    const hardSolved = acSubmissionNum.find((item: any) => item.difficulty === "Hard").count;

    return {
      username: matchedUser.username,
      totalSolved,
      easySolved,
      mediumSolved,
      hardSolved,
      rating: userContestRanking?.rating ? Math.round(userContestRanking.rating) : null,
      globalRanking: userContestRanking?.globalRanking || Number(matchedUser.profile?.ranking) || null,
      submissionCalendar: matchedUser.submissionCalendar ? JSON.parse(matchedUser.submissionCalendar) : {},
      raw: data,
    };
  } catch (error: any) {
    // A mistyped handle is routine; only real failures belong at error level.
    logger[error instanceof Error && error.message === "User not found" ? "info" : "error"]("LeetCode profile lookup failed", { error });
    throw error;
  }
};
