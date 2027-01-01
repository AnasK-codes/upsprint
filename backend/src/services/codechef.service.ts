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
  /** null when CodeChef shows the user as inactive; undefined when the page could not be read. */
  globalRank?: number | null;
  countryRank?: number | null;
  raw: any;
  contests?: ContestStats[];
  calendar?: Record<string, number>;
}

/** The rank is above its label: `<strong>61</strong></a> Global Rank`. Inactive users have a word there instead. */
function profileRank(html: string, label: string) {
  const value = html.match(new RegExp(`<strong>\\s*([\\w,]+)\\s*</strong>\\s*</a>\\s*(?:&nbsp;)?\\s*${label}`))?.[1];
  if (value === undefined) return undefined;
  return /^[\d,]+$/.test(value) ? Number(value.replace(/,/g, "")) : null;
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
      { ...platformRequestConfig, maxContentLength: 4 * 1024 * 1024 }
    ));

    const html = response.data;
    if (!/class="[^"]*user-details-container/.test(html)) {
      // CodeChef sends unknown users to its home page. Any other page without a profile is a bad answer worth retrying.
      const landedOn: string | undefined = response.request?.res?.responseUrl;
      if (landedOn && !new URL(landedOn).pathname.startsWith("/users/")) throw new Error("User not found");
      throw new Error("CodeChef profile layout unavailable");
    }

    // Extract Rating. The number may be followed by other text inside the element.
    const ratingMatch = html.match(/class="rating-number">\s*(\d+)/);
    const contests = codechefContests(html);
    // If the header cannot be read, the latest rated contest carries the same number.
    const latestContest = [...contests].sort((a, b) => b.date.getTime() - a.date.getTime())
      .find((contest) => contest.newRating);
    const rating = (ratingMatch ? parseInt(ratingMatch[1], 10) : latestContest?.newRating) || null;

    // Extract Stars
    const starCount = html.match(/class="rating-star">([\s\S]*?)<\/div>/)?.[1].match(/★|&#9733;/g)?.length;
    const stars = starCount ? `${starCount}★` : "";

    // Extract Ranks
    const globalRank = profileRank(html, "Global Rank");
    const countryRank = profileRank(html, "Country Rank");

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
    // A mistyped handle is routine; only real failures belong at error level.
    logger[error instanceof Error && error.message === "User not found" ? "info" : "error"]("CodeChef profile lookup failed", { error });
    throw error;
  }
};
