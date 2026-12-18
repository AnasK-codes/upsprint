/**
 * Pure helpers for the progress dashboard. A "day" is a UTC-midnight millisecond label
 * of a calendar date (see utils/activityDays.ts), never a submission timestamp.
 */
export const DAY_MS = 86_400_000;
export const RANGES = ["30d", "90d", "1y", "all"] as const;
export type ProgressRange = (typeof RANGES)[number];

const SPAN_DAYS = { "30d": 30, "90d": 90, "1y": 365 } as const;
/** Longest comparison window: month-over-month needs this many days of history. */
export const DELTA_WINDOW_DAYS = 60;

export const dayKey = (day: number) => new Date(day).toISOString().slice(0, 10);

/** First calendar day of the range (inclusive), or null for the whole history. */
export function rangeStart(range: ProgressRange, today: number): number | null {
  return range === "all" ? null : today - (SPAN_DAYS[range] - 1) * DAY_MS;
}

/** A streak only counts as current if it reaches today or yesterday. */
export function currentStreak(lastEnd: number | null, length: number, today: number) {
  return lastEnd !== null && lastEnd >= today - DAY_MS ? length : 0;
}

/** Last point on or before `day`, for ascending `points`. */
export function asOf<T extends { day: number }>(points: T[], day: number): T | undefined {
  let found: T | undefined;
  for (const point of points) {
    if (point.day > day) break;
    found = point;
  }
  return found;
}

/** A missing side means the change is unknown, not zero. */
export const change = (now: number | null | undefined, before: number | null | undefined) =>
  now == null || before == null ? null : now - before;

/** Keep at most `max` evenly spaced items, always including the first and the last. */
export function thin<T>(items: T[], max: number): T[] {
  if (items.length <= max || max < 2) return items;
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(items[Math.round((i * (items.length - 1)) / (max - 1))]);
  return out;
}

export const normalizeTag = (tag: string) => tag.trim().toLowerCase().replace(/[\s_]+/g, "-");

export interface TopicInput { platform: string; tag: string; solved: number }
export interface Topic { tag: string; solved: number; share: number; byPlatform: Record<string, number> }

/**
 * Every platform contributes equally: a tag's share is its mean share across the platforms
 * that report topic data, so a platform with thousands of solves cannot drown out the rest.
 */
export function normalizeTopics(rows: TopicInput[]): Topic[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.platform, (totals.get(row.platform) ?? 0) + row.solved);
  const platforms = [...totals].filter(([, total]) => total > 0).map(([platform]) => platform);
  const tags = new Map<string, Topic>();
  for (const row of rows) {
    const total = totals.get(row.platform) ?? 0;
    if (row.solved <= 0 || total <= 0) continue;
    const tag = normalizeTag(row.tag);
    const topic = tags.get(tag) ?? { tag, solved: 0, share: 0, byPlatform: {} };
    topic.solved += row.solved;
    topic.share += row.solved / total / platforms.length;
    topic.byPlatform[row.platform] = (topic.byPlatform[row.platform] ?? 0) + row.solved;
    tags.set(tag, topic);
  }
  return [...tags.values()].sort((a, b) => b.share - a.share || b.solved - a.solved || a.tag.localeCompare(b.tag));
}

/** Strengths and least-practised topics are only meaningful with enough topics to compare. */
export function topicHighlights(topics: Topic[]) {
  if (topics.length < 6) return { strengths: [] as Topic[], leastPracticed: [] as Topic[] };
  return { strengths: topics.slice(0, 3), leastPracticed: topics.slice(-3).reverse() };
}

export const percentile = (behind: number, total: number) =>
  total > 1 ? Math.round((behind / (total - 1)) * 100) : null;
