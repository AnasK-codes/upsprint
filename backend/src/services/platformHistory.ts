import type { ContestStats } from "../platforms/types.js";

export function optionalInteger(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Math.round(Number(value));
  return Number.isInteger(number) && number >= -2147483648 && number <= 2147483647 ? number : null;
}

export function unixDate(value: unknown) {
  const seconds = optionalInteger(value);
  return seconds !== null && seconds > 0 ? new Date(seconds * 1000) : null;
}

export function leetcodeContests(rows: Array<{
  attended?: boolean; contest?: {title?: string; startTime?: number}; rating?: number; ranking?: number;
}>): ContestStats[] {
  const results: ContestStats[] = [];
  let previous: number | null = null;
  const attended = rows.filter((r) => r.attended && r.contest?.startTime)
    .sort((a, b) => a.contest!.startTime! - b.contest!.startTime!);
  for (const row of attended) {
    const date = unixDate(row.contest?.startTime);
    if (!date || !row.contest?.title) continue;
    const rating = optionalInteger(row.rating);
    results.push({
      platform: "leetcode", contestId: String(row.contest.startTime), contestName: row.contest.title,
      date, rank: optionalInteger(row.ranking), oldRating: previous, newRating: rating,
    });
    if (rating !== null) previous = rating;
  }
  return results;
}

export function leetcodeTags(groups: Record<string, Array<{tagSlug?: string; problemsSolved?: number}>>) {
  const tags: Record<string, number> = Object.create(null);
  for (const rows of Object.values(groups)) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const count = optionalInteger(row.problemsSolved);
      if (row.tagSlug && count !== null && count >= 0) tags[row.tagSlug] = Math.max(tags[row.tagSlug] ?? 0, count);
    }
  }
  return tags;
}

export function codechefContests(html: string): ContestStats[] {
  // CodeChef's profile embeds a JSON rating chart. Treat its format as optional.
  const match = html.match(/\b(?:all_rating|allRating)\s*=\s*(\[[^;]*?\])\s*;/);
  if (!match) return [];
  try {
    const rows: Array<Record<string, unknown>> = JSON.parse(match[1]);
    if (!Array.isArray(rows)) return [];
    const contests = rows.flatMap((row): ContestStats[] => {
      if (!row || typeof row.code !== "string" || typeof row.name !== "string") return [];
      const date = new Date(String(row.end_date ?? row.date ?? "").replace(" ", "T") + (
        /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(String(row.end_date)) ? "Z" : ""
      ));
      if (!Number.isFinite(date.getTime())) return [];
      return [{
        platform: "codechef", contestId: row.code, contestName: row.name, date,
        rank: optionalInteger(row.rank), oldRating: optionalInteger(row.old_rating), newRating: optionalInteger(row.rating),
      }];
    }).sort((a, b) => a.date.getTime() - b.date.getTime());
    // The chart lists only the rating after each contest, so the one before it comes from the previous row.
    contests.forEach((contest, i) => { contest.oldRating ??= contests[i - 1]?.newRating ?? null; });
    return contests;
  } catch {
    return [];
  }
}

/** CodeChef's profile heatmap is optional and only exposes date-level counts. */
export function codechefCalendar(html: string): Record<string, number> | undefined {
  const match = html.match(/\b(?:userDailySubmissionsStats|heatMapData)\s*=\s*(\[[^;]*?\])\s*;/);
  if (!match) return undefined;
  try {
    const rows: Array<{ date?: unknown; value?: unknown; count?: unknown }> = JSON.parse(match[1]);
    if (!Array.isArray(rows)) return undefined;
    const pairs: Array<[string, number]> = [];
    for (const row of rows) {
      // CodeChef writes 2025-3-9, without leading zeros.
      const [, year, month, day] = typeof row?.date === "string" ? /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(row.date) ?? [] : [];
      const label = year && `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      const date = label ? new Date(`${label}T00:00:00Z`) : null;
      const count = optionalInteger(row?.count ?? row?.value);
      if (date && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === label && count !== null && count >= 0) {
        pairs.push([String(date.getTime() / 1000), count]);
      }
    }
    return rows.length && !pairs.length ? undefined : Object.fromEntries(pairs);
  } catch {
    return undefined;
  }
}
