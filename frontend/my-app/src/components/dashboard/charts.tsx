"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pie, PieChart, Sector, type PieSectorShapeProps, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useInView } from "framer-motion";
import { useAnimate } from "@/components/leaderboard/Flair";
import type { ProgressData } from "@/services/api";
import { cn } from "@/utils/cn";
import { daysBetween, heatLevel, type DifficultyPoint } from "./derive";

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

  useEffect(() => { scroller.current?.scrollTo({ left: scroller.current.scrollWidth }); }, [columns]);

  const months = cells.filter((cell) => cell.row === 0 || cell.date === from).reduce<Array<{ column: number; label: string }>>((list, cell) => {
    const label = new Date(stamp(cell.date)).toLocaleDateString("en", { month: "short", timeZone: "UTC" });
    if (list.at(-1)?.label !== label && (list.at(-1) === undefined || cell.column - list.at(-1)!.column >= 3)) list.push({ column: cell.column, label });
    return list;
  }, []);

  // Fill the panel when there are few weeks, but never shrink below a readable cell.
  const CELL = available ? Math.min(32, Math.max(11, Math.floor((available - LEFT) / columns) - GAP)) : 12;
  const width = LEFT + columns * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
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

/* ───────────── Difficulty donut ───────────── */

const levels = ["easy", "medium", "hard"] as const;

/** The current split as a donut, with each level's count, share and change over the range. */
export function DifficultyChart({ points }: { points: DifficultyPoint[] }) {
  const now = points.at(-1)!;
  const first = points[0];
  const total = now.easy + now.medium + now.hard;
  const [active, setActive] = useState<number>();
  const rows = levels.map((level) => ({
    level, value: now[level], change: now[level] - first[level], share: total ? Math.round((now[level] / total) * 100) : 0, fill: difficultyColors[level],
  }));
  return (
    <div className="grid gap-4">
      <div className="relative">
        <ChartContainer className="h-[210px]" label={`Solved by difficulty: ${rows.map((row) => `${row.value} ${row.level}`).join(", ")}.`}>
          <PieChart accessibilityLayer>
            <Pie data={rows} dataKey="value" nameKey="level" innerRadius={68} outerRadius={94} paddingAngle={total ? 3 : 0} cornerRadius={8} stroke="none" startAngle={90} endAngle={-270}
              onMouseEnter={(_, index) => setActive(index)} onMouseLeave={() => setActive(undefined)} onClick={(_, index) => setActive(index)}
              shape={(props: PieSectorShapeProps) => <Sector {...props} outerRadius={Number(props.outerRadius) + (props.index === active ? 6 : 0)} fillOpacity={active === undefined || props.index === active ? 1 : 0.35} />} />
          </PieChart>
        </ChartContainer>
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="font-display text-2xl font-extrabold tabular-nums text-ink">{new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(active === undefined ? total : rows[active].value)}</span>
          <span className="text-xs text-muted capitalize">{active === undefined ? "solved" : `${rows[active].level} · ${rows[active].share}%`}</span>
        </div>
      </div>
      <ul className="grid gap-3">
        {rows.map((row, index) => (
          <li key={row.level} onPointerEnter={() => setActive(index)} onPointerLeave={() => setActive(undefined)}
            className={cn("grid gap-1.5 transition-opacity", active !== undefined && active !== index && "opacity-50")}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="flex items-center gap-2 font-semibold text-muted capitalize"><span aria-hidden className="size-2.5 rounded-full" style={{ background: row.fill }} />{row.level}</span>
              <span className="tabular-nums"><strong className="text-ink">{row.value.toLocaleString()}</strong><span className="ml-1.5 text-xs text-muted">{row.share}%{row.change > 0 ? ` · +${row.change.toLocaleString()}` : ""}</span></span>
            </p>
            <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]"><span className="block h-full rounded-full" style={{ width: `${row.share}%`, background: row.fill }} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────── Topic radar ───────────── */

// After shadcn's "Radar Chart - Dots".
export function TopicRadar({ topics }: { topics: ProgressData["topics"]["radar"] }) {
  // The shape mounts when the chart scrolls into view, which is what plays its grow-in animation.
  const [ref, width] = useWidth<HTMLDivElement>();
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const animate = useAnimate();
  const narrow = width > 0 && width < 340;
  const short = (tag: string) => (tag.length > (narrow ? 9 : 11) ? `${tag.slice(0, narrow ? 8 : 10)}…` : tag);
  // Leave room either side for the labels; the rings are placed in pixels, so the radius is too.
  const radius = Math.max(48, Math.min(96, (width || 400) / 2 - 76));
  return (
    <div ref={ref}>
    <ChartContainer className="mx-auto h-[270px] max-w-md" label={`Topic radar. Most practised: ${topics.slice(0, 3).map((topic) => topic.tag).join(", ")}.`}>
      <RadarChart data={topics} outerRadius={radius} accessibilityLayer>
        <ChartTooltip cursor={false} content={<ChartTooltipContent value={(row) => ({ title: String(row.tag), detail: `${Number(row.solved).toLocaleString()} solved` })} />} />
        <PolarAngleAxis dataKey="tag" tickFormatter={short} tick={{ fontSize: 11, fontWeight: 600, fill: "var(--foreground)" }} />
        <PolarGrid gridType="polygon" polarRadius={[0.2, 0.4, 0.6, 0.8, 1].map((ring) => ring * radius)} />
        <PolarRadiusAxis domain={[0, 1]} tick={false} axisLine={false} />
        {inView && <Radar isAnimationActive={animate} animationDuration={1300} animationEasing="ease-out" dataKey="score" stroke="#e2561b" strokeWidth={2} fill="#f97316" fillOpacity={0.28} dot={{ r: 4, fill: "#e2561b", fillOpacity: 1, stroke: "#fff", strokeWidth: 1.5 }} />}
      </RadarChart>
    </ChartContainer>
    </div>
  );
}
