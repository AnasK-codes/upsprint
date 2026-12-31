import logger from "../utils/logger.js";
import { codechefCalendar, codechefContests } from "./platformHistory.js";
import type { ContestStats } from "../platforms/types.js";
import axios from "axios";
import { observePlatformRequest } from "../utils/metrics.js";
import { platformRequestConfig } from "../utils/http.js";

export interface CodeChefProfile {
  username: string;
  /** null when the page shows no rating: unrated, or markup we could not read. */
  rating: number | null;
  stars: string;
  globalRank: number | null;
  countryRank: number | null;
  raw: any;
  contests?: ContestStats[];
  calendar?: Record<string, number>;
}

const codeChefProfileUrl = (username: string) =>
  `${process.env.CODECHEF_BASE_URL ?? "https://www.codechef.com"}/users/${encodeURIComponent(username)}`;

export async function fetchCodeChefPublicName(username: string) {
  const { data: html } = await observePlatformRequest("codechef", () => axios.get<string>(
    codeChefProfileUrl(username), { ...platformRequestConfig, maxRedirects: 0, maxContentLength: 4 * 1024 * 1024 }
  ));

  // Read the profile header and its adjacent account identity, excluding comments,
  // scripts, and user content elsewhere on the page.
  const profile = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, "").match(
    /<div\b[^>]*class=["'][^"']*\buser-details-container\b[^"']*["'][^>]*>\s*<header\b[^>]*>([\s\S]*?)<\/header>\s*<section\b[^>]*class=["']user-details["'][^>]*>([\s\S]*?)<\/section>/i
  );
  if (!profile) throw new Error("CodeChef profile layout unavailable");
  const field = profile[1].match(/<h1\b[^>]*>([^<]*)<\/h1>/i)?.[1];
  const handle = profile[2].match(/<span\b[^>]*class=["']m-username--link["'][^>]*>([^<]*)<\/span>/i)?.[1];
  if (!handle) throw new Error("CodeChef profile handle unavailable");
  return { handle, field };
}

export const fetchCodeChefProfile = async (username: string): Promise<CodeChefProfile> => {
  try {
    const response = await observePlatformRequest("codechef", () => axios.get(
      codeChefProfileUrl(username),
      platformRequestConfig
    ));

    const html = response.data;

    // Extract Rating. The number may be followed by other text inside the element.
    const ratingMatch = html.match(/class="rating-number">\s*(\d+)/);
    const contests = codechefContests(html);
    // If the header cannot be read, the latest rated contest carries the same number.
    const latestContest = [...contests].sort((a, b) => b.date.getTime() - a.date.getTime())
      .find((contest) => contest.newRating);
    const rating = (ratingMatch ? parseInt(ratingMatch[1], 10) : latestContest?.newRating) || null;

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
      contests,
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
