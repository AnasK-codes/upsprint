import axios from "axios";
import { HTTP_TIMEOUT_MS, USER_AGENT } from "../utils/http.js";

export type ContestInfo = { platform: string; externalId: string; name: string; startsAt: Date; durationSeconds: number; url: string };
export type ContestSource = {
  platform: string;
  /** True when the source lists every upcoming contest, so a missing one means it was cancelled. */
  complete: boolean;
  fetch(): Promise<ContestInfo[]>;
};
export type JsonFetcher = (url: string, init?: { method?: "GET" | "POST"; body?: unknown }) => Promise<unknown>;

/** Every call has a timeout. Tests pass their own fetcher and never reach the platforms. */
export const httpJson: JsonFetcher = async (url, init = {}) => {
  const response = await axios.request({
    url, method: init.method ?? "GET", data: init.body, timeout: HTTP_TIMEOUT_MS,
    headers: { "User-Agent": USER_AGENT, ...(init.body ? { "Content-Type": "application/json" } : {}) },
  });
  return response.data;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const text = (value: unknown, max = 300) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);
const seconds = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };

export function parseCodeforces(payload: unknown): ContestInfo[] {
  if (!isRecord(payload) || payload.status !== "OK" || !Array.isArray(payload.result)) throw new Error("Unexpected Codeforces response");
  return payload.result.flatMap((row): ContestInfo[] => {
    if (!isRecord(row) || row.phase !== "BEFORE") return [];
    const start = seconds(row.startTimeSeconds), duration = seconds(row.durationSeconds), name = text(row.name);
    if (start === null || duration === null || !name || (typeof row.id !== "number" && typeof row.id !== "string")) return [];
    return [{ platform: "codeforces", externalId: String(row.id), name, startsAt: new Date(start * 1000), durationSeconds: duration, url: `https://codeforces.com/contests/${row.id}` }];
  });
}

export function parseLeetCode(payload: unknown): ContestInfo[] {
  const list = isRecord(payload) && isRecord(payload.data) ? payload.data.topTwoContests : null;
  if (!Array.isArray(list)) throw new Error("Unexpected LeetCode response");
  return list.flatMap((row): ContestInfo[] => {
    if (!isRecord(row)) return [];
    const slug = text(row.titleSlug, 120), name = text(row.title), start = seconds(row.startTime), duration = seconds(row.duration);
    if (!slug || !name || start === null || duration === null) return [];
    return [{ platform: "leetcode", externalId: slug, name, startsAt: new Date(start * 1000), durationSeconds: duration, url: `https://leetcode.com/contest/${slug}` }];
  });
}

export function parseCodeChef(payload: unknown): ContestInfo[] {
  const list = isRecord(payload) ? payload.future_contests : null;
  if (!Array.isArray(list)) throw new Error("Unexpected CodeChef response");
  return list.flatMap((row): ContestInfo[] => {
    if (!isRecord(row)) return [];
    const code = text(row.contest_code, 80), name = text(row.contest_name);
    const start = typeof row.contest_start_date_iso === "string" ? Date.parse(row.contest_start_date_iso) : NaN;
    const minutes = seconds(row.contest_duration);
    if (!code || !name || Number.isNaN(start) || minutes === null) return [];
    return [{ platform: "codechef", externalId: code, name, startsAt: new Date(start), durationSeconds: minutes * 60, url: `https://www.codechef.com/${code}` }];
  });
}

// Resolved per call, like the profile services, so a local worker can use the mock server.
const baseUrl = (name: string, fallback: string) => process.env[`${name}_BASE_URL`] ?? fallback;

export function defaultSources(get: JsonFetcher = httpJson): ContestSource[] {
  return [
    { platform: "codeforces", complete: true, fetch: async () => parseCodeforces(await get(`${baseUrl("CODEFORCES", "https://codeforces.com")}/api/contest.list?gym=false`)) },
    // topTwoContests only lists the next weekly and biweekly, so absence is not a cancellation.
    { platform: "leetcode", complete: false, fetch: async () => parseLeetCode(await get(`${baseUrl("LEETCODE", "https://leetcode.com")}/graphql`, {
      method: "POST", body: { query: "{ topTwoContests { title titleSlug startTime duration } }" } })) },
    { platform: "codechef", complete: true, fetch: async () => parseCodeChef(await get(`${baseUrl("CODECHEF", "https://www.codechef.com")}/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all`)) },
  ];
}
