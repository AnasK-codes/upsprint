const DAY_MS = 86_400_000;

export function isTimezone(value: string): boolean {
  try {
    // Disallow fixed offsets so all stored values are also valid in PostgreSQL.
    return /^(?:UTC|[A-Za-z][\w+-]*(?:\/[\w+-]+)+)$/.test(value) &&
      Boolean(new Intl.DateTimeFormat("en", { timeZone: value }));
  } catch {
    return false;
  }
}

/** Encode a calendar date as UTC midnight, independent of the host timezone. */
export function calendarDay(instant: Date, timezone: string): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(instant);
  const number = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return new Date(Date.UTC(number("year"), number("month") - 1, number("day")));
}

/** Days are UTC-midnight labels of local dates, not submission timestamps. Frozen days keep a streak alive. */
export function summarizeActivity(dayLabels: Date[], timezone: string, now = new Date(), frozenLabels: Date[] = []) {
  const today = calendarDay(now, timezone).getTime();
  const frozen = new Set(frozenLabels.map((date) => date.getTime()).filter((day) => day <= today));
  const days = new Set<number>();
  let latest = -Infinity;
  for (const date of dayLabels) {
    const day = date.getTime();
    if (day <= today) {
      days.add(day);
      latest = Math.max(latest, day);
    }
  }
  let currentStreak = 0;
  let day = days.has(today) ? today : today - DAY_MS;
  // A frozen day bridges a missed day without adding to the streak length.
  while (days.has(day) || frozen.has(day)) {
    if (days.has(day)) currentStreak++;
    day -= DAY_MS;
  }
  return {
    currentStreak,
    totalActiveDays: days.size,
    lastActivityDate: Number.isFinite(latest) ? new Date(latest) : null,
  };
}
