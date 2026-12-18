import axios from "axios";
import { observePlatformRequest } from "../utils/metrics.js";
import { platformRequestConfig } from "../utils/http.js";

/**
 * AtCoder, read from the public profile page only. Its robots.txt disallows /users/<name>/history/,
 * so the contest history JSON is deliberately not used and no contests are stored for AtCoder.
 * Resolved per call so tests can point ATCODER_BASE_URL at a local server.
 */
const baseUrl = () => process.env.ATCODER_BASE_URL ?? "https://atcoder.jp";
const profileUrl = (username: string) => `${baseUrl()}/users/${encodeURIComponent(username)}`;

/** AtCoder user names are 3 to 16 letters, digits or underscores. */
export const isAtCoderHandle = (handle: string) => /^[A-Za-z0-9_]{3,16}$/.test(handle);

export interface AtCoderProfile {
  username: string;
  /** Null for people who have never competed in a rated contest. */
  rating: number | null;
  maxRating: number | null;
  /** The title AtCoder shows under the name. It follows the highest rating reached. */
  title: string | null;
  globalRank: number | null;
  ratedMatches: number | null;
  lastCompeted: string | null;
  /** The editable field used for ownership proof. Never stored in raw data. */
  affiliation: string | null;
}

const decode = (value: string) => value
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#43;/g, "+").replace(/&amp;/g, "&");
const text = (html: string) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

/** `<th>Label</th><td>value</td>` rows from AtCoder's definition tables. */
function rows(html: string) {
  const out = new Map<string, string>();
  for (const [, label, value] of html.matchAll(/<tr>\s*<th\b[^>]*>([\s\S]*?)<\/th>\s*<td\b[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi)) {
    const key = text(label);
    if (!out.has(key)) out.set(key, value);
  }
  return out;
}

const firstInt = (html: string | undefined) => {
  // Large ranks are written with thousands separators, e.g. "1,204th".
  const match = html && text(html).replace(/(\d),(?=\d{3}(?!\d))/g, "$1").match(/-?\d+/);
  return match ? Number(match[0]) : null;
};

/** Pure: turn the profile page into numbers. Throws when the page is not a user profile. */
export function parseAtCoderProfile(html: string): AtCoderProfile {
  const name = html.match(/<a\b[^>]*href=["']\/users\/([A-Za-z0-9_]+)["'][^>]*class=["']username["']/i)?.[1]
    ?? html.match(/<a\b[^>]*class=["']username["'][^>]*href=["']\/users\/([A-Za-z0-9_]+)["']/i)?.[1];
  if (!name) throw new Error("AtCoder profile layout unavailable");
  const table = rows(html);
  const title = html.match(/<h3>\s*<b>([^<]+)<\/b>/i)?.[1];
  const affiliation = table.get("Affiliation");
  const last = table.get("Last Competed");
  return {
    username: name,
    rating: firstInt(table.get("Rating")),
    maxRating: firstInt(table.get("Highest Rating")),
    title: title ? text(title) || null : null,
    globalRank: firstInt(table.get("Rank")),
    ratedMatches: firstInt(table.get("Rated Matches")),
    lastCompeted: last ? text(last).replace(/\//g, "-") || null : null,
    affiliation: affiliation === undefined ? null : text(affiliation),
  };
}

async function fetchPage(username: string) {
  if (!isAtCoderHandle(username)) throw new Error("User not found");
  try {
    const { data } = await observePlatformRequest("atcoder", () => axios.get<string>(profileUrl(username), {
      ...platformRequestConfig, maxRedirects: 0, maxContentLength: 4 * 1024 * 1024, responseType: "text",
    }));
    return data;
  } catch (error) {
    // A missing user is a permanent answer; anything else is a transient failure the queue may retry.
    if (axios.isAxiosError(error) && (error.response?.status === 404 || error.response?.status === 302)) throw new Error("User not found", { cause: error });
    throw error;
  }
}

export async function fetchAtCoderProfile(username: string): Promise<AtCoderProfile> {
  return parseAtCoderProfile(await fetchPage(username));
}

export async function fetchAtCoderPublicAffiliation(username: string) {
  const profile = await fetchAtCoderProfile(username);
  return { handle: profile.username, field: profile.affiliation };
}
