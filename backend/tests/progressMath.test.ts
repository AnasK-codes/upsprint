import { describe, expect, it } from "vitest";
import {
  DAY_MS, asOf, change, currentStreak, normalizeTopics, percentile, rangeStart, thin, topicHighlights,
} from "../src/utils/progressMath.js";

const today = Date.UTC(2026, 11, 18);

describe("progress math", () => {
  it("starts ranges on the right calendar day", () => {
    expect(rangeStart("30d", today)).toBe(today - 29 * DAY_MS);
    expect(rangeStart("1y", today)).toBe(today - 364 * DAY_MS);
    expect(rangeStart("all", today)).toBeNull();
  });

  it("keeps a streak alive through yesterday only", () => {
    expect(currentStreak(today, 4, today)).toBe(4);
    expect(currentStreak(today - DAY_MS, 4, today)).toBe(4);
    expect(currentStreak(today - 2 * DAY_MS, 4, today)).toBe(0);
    expect(currentStreak(null, 0, today)).toBe(0);
  });

  it("looks up the last value on or before a day and treats missing data as unknown", () => {
    const points = [{ day: 1, v: 10 }, { day: 5, v: 20 }];
    expect(asOf(points, 4)?.v).toBe(10);
    expect(asOf(points, 5)?.v).toBe(20);
    expect(asOf(points, 0)).toBeUndefined();
    expect(change(20, 10)).toBe(10);
    expect(change(20, null)).toBeNull();
    expect(change(undefined, 5)).toBeNull();
    expect(change(0, 0)).toBe(0);
  });

  it("thins a series but keeps both ends", () => {
    const items = Array.from({ length: 1000 }, (_, i) => i);
    const out = thin(items, 100);
    expect(out).toHaveLength(100);
    expect(out[0]).toBe(0);
    expect(out.at(-1)).toBe(999);
    expect(thin([1, 2, 3], 100)).toEqual([1, 2, 3]);
  });

  it("weights every platform equally when normalising topics", () => {
    const topics = normalizeTopics([
      { platform: "leetcode", tag: "Dynamic Programming", solved: 900 },
      { platform: "leetcode", tag: "array", solved: 100 },
      { platform: "codeforces", tag: "dynamic-programming", solved: 1 },
      { platform: "codeforces", tag: "math", solved: 9 },
    ]);
    const dp = topics.find((topic) => topic.tag === "dynamic-programming")!;
    expect(dp.solved).toBe(901);
    expect(dp.byPlatform).toEqual({ leetcode: 900, codeforces: 1 });
    expect(dp.share).toBeCloseTo((0.9 + 0.1) / 2);
    expect(topics.map((topic) => topic.tag)[0]).toBe("dynamic-programming");
    expect(topics.reduce((total, topic) => total + topic.share, 0)).toBeCloseTo(1);
  });

  it("only calls out strengths and weaknesses with enough topics to compare", () => {
    const few = normalizeTopics([{ platform: "leetcode", tag: "a", solved: 5 }, { platform: "leetcode", tag: "b", solved: 3 }]);
    expect(topicHighlights(few)).toEqual({ strengths: [], leastPracticed: [] });
    const many = normalizeTopics(Array.from({ length: 8 }, (_, i) => ({ platform: "leetcode", tag: `t${i}`, solved: 80 - i * 10 })));
    expect(topicHighlights(many).strengths.map((t) => t.tag)).toEqual(["t0", "t1", "t2"]);
    expect(topicHighlights(many).leastPracticed.map((t) => t.tag)).toEqual(["t7", "t6", "t5"]);
  });

  it("computes percentile from users strictly behind", () => {
    expect(percentile(2, 4)).toBe(67);
    expect(percentile(0, 10)).toBe(0);
    expect(percentile(9, 10)).toBe(100);
    expect(percentile(0, 1)).toBeNull();
  });
});
