import type { ProgressData, ProgressWindow } from "@/services/api";

type Series = ProgressData["solved"]["series"];
export type DifficultyPoint = { date: string; easy: number; medium: number; hard: number };

/**
 * Stack the per-platform difficulty series into one. Each platform's last known values carry
 * forward, and a platform contributes nothing before its first observation: unknown is not zero.
 */
export function combineDifficulty(series: Series, platforms: string[]): DifficultyPoint[] {
  const usable = platforms.filter((platform) => series[platform]?.some((p) => p.easy !== null || p.medium !== null || p.hard !== null));
  const dates = [...new Set(usable.flatMap((platform) => series[platform].map((point) => point.date)))].sort();
  return dates.map((date) => {
    let easy = 0, medium = 0, hard = 0;
    for (const platform of usable) {
      const latest = [...series[platform]].reverse().find((point) => point.date <= date);
      if (!latest) continue;
      easy += latest.easy ?? 0;
      medium += latest.medium ?? 0;
      hard += latest.hard ?? 0;
    }
    return { date, easy, medium, hard };
  });
}

/** Add up a window's per-platform changes. A null sum means no selected platform has data. */
export function sumWindow(window: ProgressWindow | null, platforms: string[]) {
  const rows = platforms.map((platform) => window?.byPlatform[platform]).filter((row) => row !== undefined);
  const known = (values: Array<number | null>) => {
    const present = values.filter((value): value is number => value !== null);
    return present.length ? present.reduce((total, value) => total + value, 0) : null;
  };
  return {
    activity: { current: rows.reduce((t, r) => t + r.activity.current, 0), previous: rows.reduce((t, r) => t + r.activity.previous, 0) },
    solved: known(rows.map((row) => row.solved)),
    ratings: Object.fromEntries(platforms.map((platform) => [platform, window?.byPlatform[platform]?.rating ?? null])),
  };
}

/** The heatmap's unavailable cutoff: the latest `from` across selected platforms that report activity. */
export function activityCoverage(platforms: ProgressData["platforms"]) {
  const reporting = platforms.filter((platform) => platform.coverage.activity.supported);
  if (!reporting.length) return { supported: false as const, from: null };
  const starts = reporting.map((platform) => platform.coverage.activity.from);
  // With no activity rows at all a supported platform still has nothing to compare, so no cutoff applies.
  return { supported: true as const, from: starts.every((start) => start !== null) ? starts.sort().at(0)! : null };
}

/** Heat levels 0-4 by quartile of the busiest day, so one huge day does not wash out the rest. */
export function heatLevel(count: number, max: number) {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Every calendar day from `from` to `to` (inclusive), as ISO strings. */
export function daysBetween(from: string, to: string) {
  const out: string[] = [];
  for (let day = Date.parse(from); day <= Date.parse(to); day += 86_400_000) out.push(new Date(day).toISOString().slice(0, 10));
  return out;
}
