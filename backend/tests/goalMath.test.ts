import { describe, expect, it } from "vitest";
import { calendarDay, summarizeActivity } from "../src/utils/activityDays.js";
import { evaluateFreezeDay, freezeEligibility, isoDay, localMidnight, periodBounds, weekStart } from "../src/utils/goalMath.js";

const day = (value: string) => Date.parse(`${value}T00:00:00Z`);
const at = (value: string) => new Date(value);
const set = (...values: string[]) => new Set(values.map(day));

describe("local time", () => {
  it("finds the real instant a local day begins", () => {
    expect(new Date(localMidnight(day("2026-03-02"), "UTC")).toISOString()).toBe("2026-03-02T00:00:00.000Z");
    expect(new Date(localMidnight(day("2026-03-02"), "Asia/Kolkata")).toISOString()).toBe("2026-03-01T18:30:00.000Z");
    expect(new Date(localMidnight(day("2026-03-02"), "America/Los_Angeles")).toISOString()).toBe("2026-03-02T08:00:00.000Z");
    expect(new Date(localMidnight(day("2026-03-02"), "Pacific/Kiritimati")).toISOString()).toBe("2026-03-01T10:00:00.000Z");
  });

  it("follows daylight saving changes on either side of the switch", () => {
    // United States, spring forward on 8 March 2026 and fall back on 1 November.
    expect(new Date(localMidnight(day("2026-03-08"), "America/New_York")).toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(new Date(localMidnight(day("2026-03-09"), "America/New_York")).toISOString()).toBe("2026-03-09T04:00:00.000Z");
    expect(new Date(localMidnight(day("2026-11-01"), "America/New_York")).toISOString()).toBe("2026-11-01T04:00:00.000Z");
    expect(new Date(localMidnight(day("2026-11-02"), "America/New_York")).toISOString()).toBe("2026-11-02T05:00:00.000Z");
    // Southern hemisphere: Sydney springs forward on 4 October 2026.
    expect(new Date(localMidnight(day("2026-10-04"), "Australia/Sydney")).toISOString()).toBe("2026-10-03T14:00:00.000Z");
    expect(new Date(localMidnight(day("2026-10-05"), "Australia/Sydney")).toISOString()).toBe("2026-10-04T13:00:00.000Z");
  });

  it("assigns the same instant to different days in different zones", () => {
    const instant = at("2026-03-01T20:00:00Z"); // Sunday evening in UTC
    expect(isoDay(calendarDay(instant, "UTC").getTime())).toBe("2026-03-01");
    expect(isoDay(calendarDay(instant, "Asia/Kolkata").getTime())).toBe("2026-03-02"); // already Monday
    expect(isoDay(calendarDay(at("2026-03-02T05:00:00Z"), "America/Los_Angeles").getTime())).toBe("2026-03-01"); // still Sunday
  });

  it("starts ISO weeks on Monday", () => {
    expect(isoDay(weekStart(day("2026-03-02")))).toBe("2026-03-02"); // Monday
    expect(isoDay(weekStart(day("2026-03-01")))).toBe("2026-02-23"); // Sunday belongs to the previous week
    expect(isoDay(weekStart(day("2026-03-04")))).toBe("2026-03-02");
    expect(periodBounds("WEEKLY", day("2026-03-04"))).toEqual({ start: day("2026-03-02"), end: day("2026-03-08") });
    expect(periodBounds("DAILY", day("2026-03-04"))).toEqual({ start: day("2026-03-04"), end: day("2026-03-04") });
  });
});

describe("streak freezes", () => {
  const today = day("2026-03-04"); // Wednesday

  it("bridges a missed day without adding to the streak", () => {
    const days = ["2026-02-28", "2026-03-01", "2026-03-02"].map((value) => new Date(day(value)));
    const now = at("2026-03-04T12:00:00Z");
    expect(summarizeActivity(days, "UTC", now).currentStreak).toBe(0);
    const frozen = [new Date(day("2026-03-03"))];
    expect(summarizeActivity(days, "UTC", now, frozen)).toMatchObject({ currentStreak: 3, totalActiveDays: 3 });
    // Active again today: the frozen day sits inside the run.
    expect(summarizeActivity([...days, new Date(today)], "UTC", now, frozen).currentStreak).toBe(4);
    // A freeze with no run next to it protects nothing.
    expect(summarizeActivity([], "UTC", now, frozen).currentStreak).toBe(0);
    expect(summarizeActivity([new Date(day("2026-02-20"))], "UTC", now, frozen).currentStreak).toBe(0);
  });

  it("only protects a recent missed day that follows a streak", () => {
    const active = set("2026-02-28", "2026-03-01", "2026-03-02");
    expect(evaluateFreezeDay(day("2026-03-03"), { today, active, frozen: set() })).toBeNull();
    expect(evaluateFreezeDay(day("2026-03-02"), { today, active, frozen: set() })).toBe("active");
    expect(evaluateFreezeDay(day("2026-03-04"), { today, active, frozen: set() })).toBe("out-of-range");
    expect(evaluateFreezeDay(day("2026-03-01"), { today, active, frozen: set() })).toBe("out-of-range");
    expect(evaluateFreezeDay(day("2026-03-03"), { today, active, frozen: set("2026-03-03") })).toBe("already-frozen");
    expect(evaluateFreezeDay(day("2026-03-03"), { today, active: set("2026-02-20"), frozen: set() })).toBe("no-streak");
  });

  it("allows one freeze per ISO week, counted in the week of the frozen day", () => {
    const active = set("2026-03-06", "2026-03-07");
    // Sunday 8 March is missed. The freeze used on Wednesday 4 March is in the same week (2 to 8 March).
    const monday = day("2026-03-09");
    expect(evaluateFreezeDay(day("2026-03-08"), { today: monday, active, frozen: set("2026-03-04") })).toBe("quota-used");
    // The same Sunday is protectable if that week's freeze is unused, even though today is already the next week.
    expect(evaluateFreezeDay(day("2026-03-08"), { today: monday, active, frozen: set() })).toBeNull();
    // A freeze from the previous week does not count against this one.
    expect(evaluateFreezeDay(day("2026-03-08"), { today: monday, active, frozen: set("2026-03-01") })).toBeNull();
  });

  it("explains why nothing can be frozen", () => {
    expect(freezeEligibility({ today, active: set("2026-03-02", "2026-03-03"), frozen: set() })).toEqual({ date: null, block: "none-missed" });
    expect(freezeEligibility({ today, active: set("2026-02-10"), frozen: set() })).toEqual({ date: null, block: "no-streak" });
    expect(freezeEligibility({ today, active: set("2026-03-02"), frozen: set("2026-03-03") }))
      .toEqual({ date: null, block: "none-missed" });
    expect(freezeEligibility({ today: day("2026-03-05"), active: set("2026-03-02"), frozen: set("2026-03-03") }))
      .toEqual({ date: null, block: "quota-used" }); // 4 March is missed after a frozen 3 March, but the week's freeze is spent
    expect(freezeEligibility({ today, active: set("2026-03-02"), frozen: set() }).date).toBe(day("2026-03-03"));
  });
});
