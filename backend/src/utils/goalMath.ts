import { DAY_MS } from "./progressMath.js";

/** Offset of `timezone` from UTC at `instant`, in minutes (positive east of Greenwich). */
export function offsetMinutes(instant: number, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(instant));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
  return (asUtc - Math.floor(instant / 1000) * 1000) / 60_000;
}

/** The real instant at which calendar day `label` (a UTC-midnight label) starts in `timezone`. */
export function localMidnight(label: number, timezone: string) {
  // Two passes settle the offset even when it changes (daylight saving) between the guess and the answer.
  let instant = label - offsetMinutes(label, timezone) * 60_000;
  instant = label - offsetMinutes(instant, timezone) * 60_000;
  return instant;
}

/** Monday of the week containing `day` (ISO weeks). */
export function weekStart(day: number) {
  const weekday = new Date(day).getUTCDay(); // 0 = Sunday
  return day - ((weekday + 6) % 7) * DAY_MS;
}

export function periodBounds(period: "DAILY" | "WEEKLY", today: number) {
  const start = period === "DAILY" ? today : weekStart(today);
  return { start, end: period === "DAILY" ? today : start + 6 * DAY_MS };
}

export const isoDay = (day: number) => new Date(day).toISOString().slice(0, 10);
export const parseDay = (value: string) => Date.parse(`${value}T00:00:00Z`);

export const FREEZES_PER_WEEK = 1;
/** A freeze can protect yesterday or the day before, so a late check-in still works. */
export const FREEZE_LOOKBACK_DAYS = 2;

export type FreezeContext = { today: number; active: Set<number>; frozen: Set<number> };
export type FreezeBlock = "out-of-range" | "active" | "already-frozen" | "no-streak" | "quota-used";
export const freezeMessages: Record<FreezeBlock | "none-missed", string> = {
  "out-of-range": "A freeze can only protect yesterday or the day before.",
  active: "You were active that day, so there’s nothing to protect.",
  "already-frozen": "That day is already frozen.",
  "no-streak": "There’s no streak to protect on that day.",
  "quota-used": "You’ve already used this week’s streak freeze.",
  "none-missed": "You haven’t missed a day, so there’s nothing to protect.",
};

const usedInWeek = (day: number, frozen: Set<number>) => {
  const start = weekStart(day);
  return [...frozen].filter((date) => date >= start && date <= start + 6 * DAY_MS).length >= FREEZES_PER_WEEK;
};

/**
 * Why `day` cannot be frozen, or null when it can. A protectable day is a recent missed day
 * that follows an active or frozen day (so there is a streak to keep), in a week whose
 * freeze is still unused. The week is that of the frozen day, not of today.
 */
export function evaluateFreezeDay(day: number, { today, active, frozen }: FreezeContext): FreezeBlock | null {
  if (day >= today || day < today - FREEZE_LOOKBACK_DAYS * DAY_MS) return "out-of-range";
  if (frozen.has(day)) return "already-frozen";
  if (active.has(day)) return "active";
  const before = day - DAY_MS;
  if (!active.has(before) && !frozen.has(before)) return "no-streak";
  return usedInWeek(day, frozen) ? "quota-used" : null;
}

/** The most recent day a freeze can protect right now, or the reason none can. */
export function freezeEligibility(context: FreezeContext) {
  const blocks: FreezeBlock[] = [];
  for (let back = 1; back <= FREEZE_LOOKBACK_DAYS; back++) {
    const day = context.today - back * DAY_MS;
    const block = evaluateFreezeDay(day, context);
    if (block === null) return { date: day, block: null };
    blocks.push(block);
  }
  const block = blocks.includes("quota-used") ? "quota-used" : blocks.includes("no-streak") ? "no-streak" : "none-missed";
  return { date: null, block } as { date: null; block: FreezeBlock | "none-missed" };
}
