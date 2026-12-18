import assert from "node:assert/strict";
import { test } from "node:test";
import { activityCoverage, combineDifficulty, daysBetween, heatLevel, percentChange, sumWindow } from "./derive.ts";

test("difficulty carries values forward and never invents zeros before a platform starts", () => {
  const series = {
    leetcode: [
      { date: "2026-01-01", total: 10, easy: 6, medium: 3, hard: 1 },
      { date: "2026-01-05", total: 20, easy: 10, medium: 7, hard: 3 },
    ],
    codeforces: [{ date: "2026-01-03", total: 5, easy: null, medium: null, hard: null }],
    codechef: [{ date: "2026-01-04", total: 9, easy: 2, medium: 2, hard: 2 }],
  };
  const points = combineDifficulty(series, ["leetcode", "codeforces", "codechef"]);
  assert.deepEqual(points.map((p) => p.date), ["2026-01-01", "2026-01-04", "2026-01-05"]);
  assert.deepEqual(points[0], { date: "2026-01-01", easy: 6, medium: 3, hard: 1 });
  assert.deepEqual(points[1], { date: "2026-01-04", easy: 8, medium: 5, hard: 3 });
  assert.deepEqual(points[2], { date: "2026-01-05", easy: 12, medium: 9, hard: 5 });
  assert.deepEqual(combineDifficulty(series, ["codeforces"]), []);
});

test("window sums ignore platforms without data and keep unknown changes null", () => {
  const window = {
    days: 7,
    byPlatform: {
      leetcode: { activity: { current: 4, previous: 2 }, solved: 6, rating: 30 },
      codeforces: { activity: { current: 1, previous: 0 }, solved: null, rating: null },
    },
    combined: { activeDays: { current: 3, previous: 2 } },
  };
  assert.deepEqual(sumWindow(window, ["leetcode", "codeforces"]), {
    activity: { current: 5, previous: 2 }, solved: 6, ratings: { leetcode: 30, codeforces: null },
  });
  assert.equal(sumWindow(window, ["codeforces"]).solved, null);
  assert.equal(sumWindow(null, ["leetcode"]).solved, null);
});

test("activity coverage only counts platforms that report activity", () => {
  const platform = (supported: boolean, from: string | null) => ({
    accountId: 1, platform: "x", username: "u", verified: true,
    coverage: { activity: { supported, from }, stats: { from: null }, difficulty: false, contests: 0, topics: 0 },
  });
  assert.deepEqual(activityCoverage([platform(false, null)]), { supported: false, from: null });
  assert.deepEqual(activityCoverage([platform(true, "2026-02-01"), platform(true, "2026-01-01")]), { supported: true, from: "2026-01-01" });
  assert.deepEqual(activityCoverage([platform(true, null)]), { supported: true, from: null });
});

test("heat levels, percentages and date spans", () => {
  assert.equal(heatLevel(0, 10), 0);
  assert.equal(heatLevel(1, 100), 1);
  assert.equal(heatLevel(100, 100), 4);
  assert.equal(percentChange(5, 0), null);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(6, 4), 50);
  assert.deepEqual(daysBetween("2026-02-27", "2026-03-02"), ["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
});
