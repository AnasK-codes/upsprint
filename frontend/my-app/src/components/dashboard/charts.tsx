"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ProgressData } from "@/services/api";
import { cn } from "@/utils/cn";
import { daysBetween, heatLevel } from "./derive";

export const platformColor = (platform: string) =>
  ({ leetcode: "var(--leetcode)", codeforces: "var(--codeforces)", codechef: "var(--codechef)", atcoder: "var(--atcoder)" })[platform] ?? "var(--muted)";
export const difficultyColors = { easy: "var(--verified)", medium: "var(--leetcode)", hard: "var(--danger)" } as const;

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const stamp = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/* ───────────── Calendar heatmap ───────────── */

const GAP = 3;
const LEFT = 28;
const TOP = 18;

export function Heatmap({ data, platforms, coverage }: {
  data: ProgressData; platforms: string[]; coverage: { supported: boolean; from: string | null };
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [wrap, available] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ date: string; x: number; y: number }>();
  const days = data.heatmap.days;
  // Long ranges show the latest year so the grid stays readable.
  const yearStart = new Date(stamp(data.today) - 364 * 86_400_000).toISOString().slice(0, 10);
  const from = data.heatmap.from && data.heatmap.from > yearStart ? data.heatmap.from : yearStart;
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const day of days) map.set(day.date, platforms.reduce((total, platform) => total + (day.byPlatform[platform] ?? 0), 0));
    return map;
  }, [days, platforms]);
  const cells = useMemo(() => {
    const first = new Date(stamp(from));
    const lead = first.getUTCDay();
    return daysBetween(from, data.today).map((date, index) => ({ date, column: Math.floor((index + lead) / 7), row: (index + lead) % 7 }));
  }, [from, data.today]);
  const columns = (cells.at(-1)?.column ?? 0) + 1;
  const max = Math.max(0, ...counts.values());
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const active = [...counts.values()].filter((count) => count > 0).length;
  const unavailable = (date: string) => !coverage.supported || (coverage.from !== null && date < coverage.from);

  const months = cells.filter((cell) => cell.row === 0 || cell.date === from).reduce<Array<{ column: number; label: string }>>((list, cell) => {
    const label = new Date(stamp(cell.date)).toLocaleDateString("en", { month: "short", timeZone: "UTC" });
    if (list.at(-1)?.label !== label && (list.at(-1) === undefined || cell.column - list.at(-1)!.column >= 3)) list.push({ column: cell.column, label });
    return list;
  }, []);

  // Fill the panel when there are few weeks, but never shrink below a readable cell.
  const CELL = available ? Math.min(32, Math.max(11, Math.floor((available - LEFT) / columns) - GAP)) : 12;
  const width = LEFT + columns * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  // Keep the latest days in view, including after the panel is measured or resized.
  useEffect(() => { scroller.current?.scrollTo({ left: scroller.current.scrollWidth }); }, [available, width]);
  return (
    <div ref={wrap}>
      <div ref={scroller} className="relative overflow-x-auto pb-1" tabIndex={0} aria-label="Activity calendar, scrollable">
        <div className="relative mx-auto" style={{ width }}>
          <svg width={width} height={height} role="img" aria-label={`${total} problems on ${active} active days in the period shown.`}>
            <defs>
              <pattern id="unavailable" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="4" height="4" fill="rgb(255 255 255 / 0.35)" />
                <line x1="0" y1="0" x2="0" y2="4" stroke="var(--control-border)" strokeOpacity="0.35" strokeWidth="1.5" />
              </pattern>
            </defs>
            {months.map(({ column, label }) => (
              <text key={`${label}${column}`} x={LEFT + column * (CELL + GAP)} y={11} className="fill-muted text-[10px]">{label}</text>
            ))}
            {["Mon", "Wed", "Fri"].map((label, index) => (
              <text key={label} x={0} y={TOP + (index * 2 + 1) * (CELL + GAP) + 10} className="fill-muted text-[10px]">{label}</text>
            ))}
            {cells.map(({ date, column, row }) => {
              const count = counts.get(date) ?? 0;
              const level = heatLevel(count, max);
              const missing = unavailable(date);
              return (
                <rect key={date} x={LEFT + column * (CELL + GAP)} y={TOP + row * (CELL + GAP)} width={CELL} height={CELL} rx={3}
                  fill={missing ? "url(#unavailable)" : level === 0 ? "rgb(120 53 15 / 0.13)" : "var(--solar-heat)"}
                  fillOpacity={missing || level === 0 ? 1 : 0.22 + level * 0.195}
                  stroke={date === data.today ? "var(--foreground)" : "transparent"} strokeWidth={1.5}
                  onPointerEnter={() => setHover({ date, x: LEFT + column * (CELL + GAP), y: TOP + row * (CELL + GAP) })}
                  onPointerLeave={() => setHover(undefined)}>
                  <title>{missing ? `${longDate(date)}: no data available` : `${longDate(date)}: ${count} problem${count === 1 ? "" : "s"}`}</title>
                </rect>
              );
            })}
          </svg>
          {hover && (
            // The scroller clips overflow, so cells in the top rows show the tooltip below instead of above.
            <div className={cn("solar-inset pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap px-2.5 py-1.5 text-xs text-ink shadow-lg", hover.y < TOP + 2 * (CELL + GAP) ? "" : "-translate-y-full")}
              style={{ left: Math.min(Math.max(hover.x + CELL / 2, 90), width - 90), top: hover.y < TOP + 2 * (CELL + GAP) ? hover.y + CELL + 6 : hover.y - 6 }}>
              <strong>{unavailable(hover.date) ? "No data available" : `${counts.get(hover.date) ?? 0} problem${(counts.get(hover.date) ?? 0) === 1 ? "" : "s"}`}</strong>
              <span className="ml-1.5 text-muted">{longDate(hover.date)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
        <p>{total.toLocaleString()} problems · {active} active day{active === 1 ? "" : "s"}</p>
        <p className="flex items-center gap-1.5" aria-hidden>
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <span key={level} className="size-3 rounded-[3px] border border-white/50" style={level === 0 ? { background: "rgb(120 53 15 / 0.13)" } : { background: "var(--solar-heat)", opacity: 0.22 + level * 0.195 }} />
          ))}
          More
          <span className="ml-2 size-3 rounded-[3px] border border-control-line/30" style={{ background: "repeating-linear-gradient(45deg, rgb(255 255 255 / .5) 0 2px, rgb(162 98 58 / .3) 2px 3px)" }} />
          No data
        </p>
      </div>
    </div>
  );
}
