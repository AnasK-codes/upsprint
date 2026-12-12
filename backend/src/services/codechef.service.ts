import logger from "../utils/logger.js";
import { codechefCalendar, codechefContests } from "./platformHistory.js";
import type { ContestStats } from "../platforms/types.js";
import axios from "axios";
import { observePlatformRequest } from "../utils/metrics.js";
import { platformRequestConfig } from "../utils/http.js";

export interface CodeChefProfile {
  username: string;
  rating: number;
  stars: string;
  globalRank: number | null;
  countryRank: number | null;
  raw: any;
  contests?: ContestStats[];
  calendar?: Record<string, number>;
}

export const fetchCodeChefProfile = async (username: string): Promise<CodeChefProfile> => {
  try {
    const response = await observePlatformRequest("codechef", () => axios.get(
      `${process.env.CODECHEF_BASE_URL ?? "https://www.codechef.com"}/users/${encodeURIComponent(username)}`,
      platformRequestConfig
    ));

    const html = response.data;

    // Extract Rating
    const ratingMatch = html.match(/class="rating-number">(\d+)<\/div>/);
    const rating = ratingMatch ? parseInt(ratingMatch[1], 10) : 0;

    // Extract Stars
    const starsMatch = html.match(/class="rating-star">.*?<span>(.*?)<\/span>/s);
    const stars = starsMatch ? starsMatch[1].trim() : "";

    // Extract Ranks
    const globalRankMatch = html.match(/Global Rank.*?<strong>(\d+)<\/strong>/s);
    const globalRank = globalRankMatch ? parseInt(globalRankMatch[1], 10) : null;

    const countryRankMatch = html.match(/Country Rank.*?<strong>(\d+)<\/strong>/s);
    const countryRank = countryRankMatch ? parseInt(countryRankMatch[1], 10) : null;

    if (!ratingMatch && !/class="[^"]*user-details-container/.test(html)) {
      throw new Error("User not found");
    }

    return {
      username,
      rating,
      stars,
      globalRank,
      countryRank,
      raw: { rating, globalRank, countryRank },
      contests: codechefContests(html),
      calendar: codechefCalendar(html),
    };
  } catch (error: any) {
    if (error.response && error.response.status === 404) {
      throw new Error("User not found");
    }
    logger.error("CodeChef profile lookup failed", { error });
    throw error;
  }
};
