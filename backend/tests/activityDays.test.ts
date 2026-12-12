import { describe, expect, it } from "vitest";
import { calendarDay, isTimezone, summarizeActivity } from "../src/utils/activityDays.js";
import { codechefCalendar } from "../src/services/platformHistory.js";

describe("local activity dates", () => {
  it("uses local midnight and treats a repeated active day as one day across DST", () => {
    const zone = "America/New_York";
    const instants = [
      "2026-03-07T18:00:00Z", "2026-03-08T05:30:00Z",
      "2026-03-09T02:30:00Z", "2026-03-09T04:30:00Z",
    ];
    const labels = instants.map((time) => calendarDay(new Date(time), zone));
    expect(labels.map((day) => day.toISOString().slice(0, 10)))
      .toEqual(["2026-03-07", "2026-03-08", "2026-03-08", "2026-03-09"]);
    expect(summarizeActivity(labels, zone, new Date("2026-03-10T16:00:00Z")).currentStreak).toBe(3);
    expect(summarizeActivity(labels, zone, new Date("2026-03-11T16:00:00Z")).currentStreak).toBe(0);
  });

  it("accepts zone IDs and rejects malformed and offset-only values", () => {
    expect(isTimezone("UTC")).toBe(true);
    expect(isTimezone("Asia/Kolkata")).toBe(true);
    expect(isTimezone("not/a/zone")).toBe(false);
    expect(isTimezone("+09:00")).toBe(false);
  });

  it("distinguishes an empty supported CodeChef calendar from an unavailable one", () => {
    expect(codechefCalendar("<div>no activity</div>")).toBeUndefined();
    expect(codechefCalendar("var userDailySubmissionsStats = [];")).toEqual({});
    expect(codechefCalendar('var heatMapData = [{"date":"2026-02-01","count":3}];'))
      .toEqual({ "1769904000": 3 });
  });
});
