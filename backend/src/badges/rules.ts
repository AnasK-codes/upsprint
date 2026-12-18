/**
 * Badge rules are data: a metric, a comparison and a threshold. Adding a badge is adding a
 * row here. Metrics are computed in metrics.ts from verified accounts only.
 */
export type Metric = "streak" | "solved" | "contests" | "ratingGain30d" | "platformsInOneDay" | "batchRank";

export type BadgeRule = {
  code: string; name: string; description: string; icon: string; category: "streak" | "solving" | "contests" | "standing";
  metric: Metric; op: "gte" | "lte"; threshold: number; sortOrder: number;
};

const rule = (sortOrder: number, r: Omit<BadgeRule, "sortOrder">): BadgeRule => ({ sortOrder, ...r });

export const BADGE_RULES: BadgeRule[] = [
  rule(10, { code: "streak-7", name: "One week", description: "Solve at least one problem a day for 7 days in a row.", icon: "flame", category: "streak", metric: "streak", op: "gte", threshold: 7 }),
  rule(11, { code: "streak-30", name: "One month", description: "Keep a 30 day streak.", icon: "flame", category: "streak", metric: "streak", op: "gte", threshold: 30 }),
  rule(12, { code: "streak-100", name: "Hundred days", description: "Keep a 100 day streak.", icon: "flame", category: "streak", metric: "streak", op: "gte", threshold: 100 }),
  rule(20, { code: "solved-100", name: "Century", description: "Solve 100 problems across your verified platforms.", icon: "check", category: "solving", metric: "solved", op: "gte", threshold: 100 }),
  rule(21, { code: "solved-500", name: "Five hundred", description: "Solve 500 problems across your verified platforms.", icon: "check", category: "solving", metric: "solved", op: "gte", threshold: 500 }),
  rule(22, { code: "three-platforms-one-day", name: "Hat trick", description: "Solve problems on LeetCode, Codeforces and CodeChef on the same day.", icon: "layers", category: "solving", metric: "platformsInOneDay", op: "gte", threshold: 3 }),
  rule(30, { code: "first-contest", name: "First contest", description: "Take part in a rated contest.", icon: "trophy", category: "contests", metric: "contests", op: "gte", threshold: 1 }),
  rule(31, { code: "rating-plus-100", name: "On the rise", description: "Gain 100 rating points on one platform within 30 days.", icon: "trending-up", category: "contests", metric: "ratingGain30d", op: "gte", threshold: 100 }),
  rule(40, { code: "batch-top-10", name: "Batch top 10", description: "Rank in the top 10 of your batch on the global leaderboard.", icon: "medal", category: "standing", metric: "batchRank", op: "lte", threshold: 10 }),
];

export type Metrics = Record<Metric, number | null>;

/** A missing metric (null) never satisfies a rule. */
export function satisfied(r: BadgeRule, metrics: Metrics) {
  const value = metrics[r.metric];
  if (value === null) return false;
  return r.op === "gte" ? value >= r.threshold : value <= r.threshold;
}
