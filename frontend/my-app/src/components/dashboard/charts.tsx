"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ProgressData } from "@/services/api";
import { cn } from "@/utils/cn";
import { platformName } from "@/utils/platforms";
import { daysBetween, heatLevel, type DifficultyPoint } from "./derive";

export const platformColor = (platform: string) =>
  ({ leetcode: "var(--leetcode)", codeforces: "var(--codeforces)", codechef: "var(--codechef)", atcoder: "var(--atcoder)" })[platform] ?? "var(--muted)";
export const difficultyColors = { easy: "var(--verified)", medium: "var(--leetcode)", hard: "var(--danger)" } as const;

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const stamp = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function useWidth<T extends HTMLElement>() {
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

function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const flip = x > width * 0.6;
  return (
    <div role="presentation" className="solar-inset pointer-events-none absolute top-1 z-10 max-w-56 px-3 py-2 text-xs leading-snug text-ink shadow-lg"
      style={{ left: flip ? undefined : x + 12, right: flip ? width - x + 12 : undefined }}>
      {children}
    </div>
  );
}

const niceTicks = (min: number, max: number, count = 4) => {
  const step = Math.max(1, Math.ceil((max - min) / count / 10) * 10);
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max + step; value += step) { ticks.push(value); if (value >= max) break; }
  return ticks;
};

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
  const CELL = available ? Math.min(22, Math.max(11, Math.floor((available - LEFT) / columns) - GAP)) : 12;
  const width = LEFT + columns * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  return (
    <div ref={wrap}>
      <div ref={scroller} className="relative overflow-x-auto pb-1" tabIndex={0} aria-label="Activity calendar, scrollable">
        <div className="relative" style={{ width }}>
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
                  fill={missing ? "url(#unavailable)" : level === 0 ? "rgb(255 255 255 / 0.5)" : "var(--solar-heat)"}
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
            <span key={level} className="size-3 rounded-[3px] border border-white/50" style={level === 0 ? { background: "rgb(255 255 255 / 0.5)" } : { background: "var(--solar-heat)", opacity: 0.22 + level * 0.195 }} />
          ))}
          More
          <span className="ml-2 size-3 rounded-[3px] border border-control-line/30" style={{ background: "repeating-linear-gradient(45deg, rgb(255 255 255 / .5) 0 2px, rgb(162 98 58 / .3) 2px 3px)" }} />
          No data
        </p>
      </div>
    </div>
  );
}

/* ───────────── Rating line chart ───────────── */

const H = 250;
const PAD = { top: 14, right: 16, bottom: 28, left: 44 };

export function RatingChart({ data, platforms }: { data: ProgressData; platforms: string[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ platform: string; date: string; rating: number; x: number; y: number }>();
  const series = platforms.filter((platform) => data.ratings[platform]?.points.length).map((platform) => ({
    platform, points: data.ratings[platform].points, contests: data.ratings[platform].contests,
  }));
  const all = series.flatMap((s) => s.points);
  const minDate = Math.min(...all.map((p) => stamp(p.date)), data.heatmap.from ? stamp(data.heatmap.from) : Infinity);
  const maxDate = Math.max(...all.map((p) => stamp(p.date)), stamp(data.today));
  const lo = Math.min(...all.map((p) => p.rating));
  const hi = Math.max(...all.map((p) => p.rating));
  const span = Math.max(40, hi - lo);
  const yMin = lo - span * 0.12, yMax = hi + span * 0.12;
  const x = (iso: string) => PAD.left + ((stamp(iso) - minDate) / Math.max(1, maxDate - minDate)) * (width - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - (value - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
  const tickCount = Math.min(5, Math.max(2, Math.floor(width / 120)));
  const xTicks = Array.from({ length: tickCount }, (_, i) =>
    new Date(minDate + ((maxDate - minDate) * i) / (tickCount - 1)).toISOString().slice(0, 10));

  function move(event: React.PointerEvent<SVGRectElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left + PAD.left;
    let best: typeof hover;
    let distance = Infinity;
    for (const s of series) for (const p of s.points) {
      const d = Math.abs(x(p.date) - px);
      if (d < distance) { distance = d; best = { platform: s.platform, date: p.date, rating: p.rating, x: x(p.date), y: y(p.rating) }; }
    }
    setHover(best);
  }
  const hoveredContest = hover && data.ratings[hover.platform].contests.find((contest) => contest.date === hover.date);

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={H} role="img"
          aria-label={`Rating history. ${series.map((s) => `${platformName(s.platform)} from ${s.points[0].rating} to ${s.points.at(-1)!.rating}`).join("; ")}.`}>
          {niceTicks(yMin, yMax).filter((tick) => tick >= yMin && tick <= yMax).map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--control-border)" strokeOpacity={0.18} />
              <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted text-[11px]">{tick}</text>
            </g>
          ))}
          {xTicks.map((tick, index) => (
            <text key={tick} x={x(tick)} y={H - 8} textAnchor={index === 0 ? "start" : index === xTicks.length - 1 ? "end" : "middle"} className="fill-muted text-[11px]">{shortDate(tick)}</text>
          ))}
          {series.map(({ platform, points, contests }) => (
            <g key={platform}>
              <polyline fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: platformColor(platform) }}
                points={points.map((p) => `${x(p.date)},${y(p.rating)}`).join(" ")} />
              {points.length === 1 && <circle cx={x(points[0].date)} cy={y(points[0].rating)} r={4} style={{ fill: platformColor(platform) }} />}
              {contests.filter((contest) => contest.newRating !== null).map((contest) => (
                <circle key={contest.contestId} cx={x(contest.date)} cy={y(contest.newRating!)} r={3.5} strokeWidth={1.5}
                  style={{ fill: "var(--card-bg)", stroke: platformColor(platform) }} />
              ))}
            </g>
          ))}
          {hover && <circle cx={hover.x} cy={hover.y} r={6} fill="none" strokeWidth={2} style={{ stroke: platformColor(hover.platform) }} />}
          <rect x={PAD.left} y={0} width={Math.max(0, width - PAD.left - PAD.right)} height={H - PAD.bottom} fill="transparent"
            onPointerMove={move} onPointerLeave={() => setHover(undefined)} />
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} width={width}>
          <p className="font-bold">{platformName(hover.platform)} · {hover.rating}</p>
          <p className="text-muted">{longDate(hover.date)}</p>
          {hoveredContest && (
            <p className="mt-1 border-t border-line pt-1">{hoveredContest.name}
              {hoveredContest.rank ? ` · rank ${hoveredContest.rank.toLocaleString()}` : ""}
              {hoveredContest.oldRating !== null && hoveredContest.newRating !== null ? ` · ${hoveredContest.newRating - hoveredContest.oldRating >= 0 ? "+" : ""}${hoveredContest.newRating - hoveredContest.oldRating}` : ""}</p>
          )}
        </Tooltip>
      )}
    </div>
  );
}

/* ───────────── Difficulty stacked area ───────────── */

export function DifficultyChart({ points }: { points: DifficultyPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<DifficultyPoint>();
  const totalOf = (p: DifficultyPoint) => p.easy + p.medium + p.hard;
  const max = Math.max(10, ...points.map(totalOf));
  const minDate = stamp(points[0].date), maxDate = stamp(points.at(-1)!.date);
  const x = (iso: string) => PAD.left + (points.length === 1 ? 0.5 : (stamp(iso) - minDate) / Math.max(1, maxDate - minDate)) * (width - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - value / (max * 1.05)) * (H - PAD.top - PAD.bottom);
  const layers = [
    { key: "easy" as const, base: () => 0 },
    { key: "medium" as const, base: (p: DifficultyPoint) => p.easy },
    { key: "hard" as const, base: (p: DifficultyPoint) => p.easy + p.medium },
  ];
  const path = (layer: (typeof layers)[number]) => {
    const top = points.map((p) => `${x(p.date)},${y(layer.base(p) + p[layer.key])}`);
    const bottom = [...points].reverse().map((p) => `${x(p.date)},${y(layer.base(p))}`);
    return `M${[...top, ...bottom].join("L")}Z`;
  };
  const ticks = niceTicks(0, max).filter((tick) => tick <= max * 1.05);

  function move(event: React.PointerEvent<SVGRectElement>) {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left + PAD.left;
    setHover(points.reduce((best, p) => (Math.abs(x(p.date) - px) < Math.abs(x(best.date) - px) ? p : best), points[0]));
  }

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={H} role="img"
          aria-label={`Problems solved by difficulty. Latest: ${points.at(-1)!.easy} easy, ${points.at(-1)!.medium} medium, ${points.at(-1)!.hard} hard.`}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--control-border)" strokeOpacity={0.18} />
              <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted text-[11px]">{tick}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 8} className="fill-muted text-[11px]">{shortDate(points[0].date)}</text>
          <text x={width - PAD.right} y={H - 8} textAnchor="end" className="fill-muted text-[11px]">{shortDate(points.at(-1)!.date)}</text>
          {points.length > 1 ? layers.map((layer) => (
            <path key={layer.key} d={path(layer)} fillOpacity={0.85} style={{ fill: difficultyColors[layer.key] }} stroke="var(--card-bg)" strokeWidth={1} />
          )) : layers.map((layer) => (
            <rect key={layer.key} x={x(points[0].date) - 16} width={32} y={y(layer.base(points[0]) + points[0][layer.key])}
              height={Math.max(0, y(layer.base(points[0])) - y(layer.base(points[0]) + points[0][layer.key]))} style={{ fill: difficultyColors[layer.key] }} />
          ))}
          {hover && <line x1={x(hover.date)} x2={x(hover.date)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--foreground)" strokeOpacity={0.4} strokeDasharray="3 3" />}
          <rect x={PAD.left} y={0} width={Math.max(0, width - PAD.left - PAD.right)} height={H - PAD.bottom} fill="transparent"
            onPointerMove={move} onPointerLeave={() => setHover(undefined)} />
        </svg>
      )}
      {hover && (
        <Tooltip x={x(hover.date)} width={width}>
          <p className="font-bold">{totalOf(hover)} solved</p>
          <p className="text-muted">{longDate(hover.date)}</p>
          <p className="mt-1">Easy {hover.easy} · Medium {hover.medium} · Hard {hover.hard}</p>
        </Tooltip>
      )}
    </div>
  );
}

/* ───────────── Topic radar ───────────── */

export function TopicRadar({ topics }: { topics: ProgressData["topics"]["radar"] }) {
  const size = 300, center = size / 2, radius = 96;
  const angle = (index: number) => (Math.PI * 2 * index) / topics.length - Math.PI / 2;
  const point = (index: number, scale: number) => [center + Math.cos(angle(index)) * radius * scale, center + Math.sin(angle(index)) * radius * scale];
  const shape = topics.map((topic, index) => point(index, Math.max(0.08, topic.score)).join(",")).join(" ");
  const label = (tag: string) => (tag.length > 11 ? `${tag.slice(0, 10)}…` : tag);
  return (
    <svg viewBox={`-50 0 ${size + 100} ${size}`} className="mx-auto w-full max-w-80" role="img"
      aria-label={`Topic radar. Most practised: ${topics.slice(0, 3).map((topic) => topic.tag).join(", ")}.`}>
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon key={ring} points={topics.map((_, index) => point(index, ring).join(",")).join(" ")} fill="none" stroke="var(--control-border)" strokeOpacity={0.22} />
      ))}
      {topics.map((_, index) => <line key={index} x1={center} y1={center} x2={point(index, 1)[0]} y2={point(index, 1)[1]} stroke="var(--control-border)" strokeOpacity={0.18} />)}
      <polygon points={shape} fill="var(--secondary)" fillOpacity={0.35} stroke="var(--secondary)" strokeWidth={2.5} strokeLinejoin="round" />
      {topics.map((topic, index) => {
        const [px, py] = point(index, Math.max(0.08, topic.score));
        const [lx, ly] = point(index, 1.2);
        return (
          <g key={topic.tag}>
            <circle cx={px} cy={py} r={3.5} fill="var(--secondary)"><title>{`${topic.tag}: ${topic.solved} solved`}</title></circle>
            <text x={lx} y={ly + 4} textAnchor={Math.abs(lx - center) < 8 ? "middle" : lx > center ? "start" : "end"} className="fill-ink text-[11px] font-semibold">{label(topic.tag)}</text>
          </g>
        );
      })}
    </svg>
  );
}
