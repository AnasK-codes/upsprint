"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { ProgressData } from "@/services/api";
import { cn } from "@/utils/cn";
import { platformName } from "@/utils/platforms";
import { BentoCard } from "./bento";
import { platformColor, useWidth } from "./charts";

const HEIGHT = 340;
const PAD = { top: 20, right: 14, bottom: 30, left: 56 };
const stamp = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const date = (iso: string, year = false) =>
  new Date(stamp(iso)).toLocaleDateString("en", { month: "short", day: "numeric", year: year ? "numeric" : undefined, timeZone: "UTC" });
const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toLocaleString()}`;

/**
 * One platform at a time, after ReUI's "Line Charts 9": headline value, High / Low / Change row,
 * dot grid, glowing line, marked extremes and a cursor tooltip. Platforms rate on different scales,
 * so overlaying them hides the shape of each.
 */
export function RatingCard({ data, platforms, description, className, children }: {
  data: ProgressData; platforms: string[]; description: string; className?: string; children?: React.ReactNode;
}) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [picked, setPicked] = useState<string>();
  const [active, setActive] = useState<number>();
  const platform = picked && platforms.includes(picked) ? picked : platforms[0];
  const rating = data.ratings[platform];
  const points = rating.points;
  const values = points.map((p) => p.rating);
  const high = Math.max(...values);
  const low = Math.min(...values);
  const change = values.at(-1)! - values[0];
  const pad = Math.max(20, (high - low) * 0.12);
  const yMin = low - pad;
  const yMax = high + pad;
  const t0 = stamp(points[0].date);
  const t1 = stamp(points.at(-1)!.date);
  const x = (iso: string) => PAD.left + ((stamp(iso) - t0) / (t1 - t0 || 1)) * (width - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - (value - yMin) / (yMax - yMin)) * (HEIGHT - PAD.top - PAD.bottom);
  const floor = HEIGHT - PAD.bottom;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.date)},${y(p.rating)}`).join(" ");
  const gridLines = [0, 1, 2, 3].map((i) => yMin + ((yMax - yMin) * (i + 0.5)) / 4);
  const tickCount = Math.min(points.length, width < 500 ? 3 : 5);
  const sampled = [...new Set(Array.from({ length: tickCount }, (_, i) => points[Math.round((i * (points.length - 1)) / Math.max(1, tickCount - 1))].date))];
  // Dates are spaced by time, so two sampled days can land on top of each other. Keep the latest of each cluster.
  const ticks = sampled.reduceRight<string[]>((kept, tick) => (kept.length && x(kept[0]) - x(tick) < 76 ? kept : [tick, ...kept]), []);
  const current = active === undefined ? undefined : points[Math.min(active, points.length - 1)];
  const contest = current && rating.contests.find((c) => c.date === current.date);
  const marked = [...new Set([values.indexOf(high), values.lastIndexOf(low), points.length - 1])];

  function move(event: PointerEvent<SVGRectElement>) {
    const at = event.clientX - event.currentTarget.ownerSVGElement!.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i].date) - at) < Math.abs(x(points[best].date) - at)) best = i;
    setActive(best);
  }
  function key(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + (event.key === "ArrowLeft" ? -1 : 1))));
  }

  return (
    <BentoCard name="Rating" Icon={TrendingUp} description={description} className={className}
      aside={platforms.length > 1 && (
        <div role="group" aria-label="Rating platform" className="flex flex-wrap gap-1.5">
          {platforms.map((p) => (
            <button key={p} type="button" aria-pressed={p === platform} onClick={() => { setPicked(p); setActive(undefined); }}
              className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/80 bg-cream-high/80 px-3 text-xs font-semibold text-ink shadow-sm transition-colors hover:bg-cream-high focus-visible:outline-2 focus-visible:outline-accent aria-pressed:border-transparent aria-pressed:bg-accent aria-pressed:text-on-accent">
              <span aria-hidden className="size-2.5 rounded-full ring-1 ring-white/70" style={{ background: platformColor(p) }} />{platformName(p)}
            </button>
          ))}
        </div>
      )}>
      <p className="text-sm font-medium text-muted">Current {platformName(platform)} rating</p>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-display text-3xl font-extrabold tabular-nums text-ink [overflow-wrap:anywhere] sm:text-4xl">{(rating.current ?? values.at(-1)!).toLocaleString()}</span>
        <span className={cn("inline-flex items-center gap-1 text-sm font-semibold", change < 0 ? "text-danger" : "text-success")}>
          {change < 0 ? <TrendingDown className="size-4" aria-hidden /> : <TrendingUp className="size-4" aria-hidden />}{signed(change)}
        </span>
      </p>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        {([["High", high.toLocaleString(), "text-[#b45309]"], ["Low", low.toLocaleString(), "text-ink"], ["Peak", (rating.peak ?? high).toLocaleString(), "text-[#c2410c]"]] as const).map(([label, value, tone]) => (
          <div key={label} className="flex gap-1.5"><dt>{label}:</dt><dd className={cn("font-semibold tabular-nums", tone)}>{value}</dd></div>
        ))}
      </dl>
      <div ref={wrap} className="relative mt-3" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" tabIndex={0} onKeyDown={key} onBlur={() => setActive(undefined)}
            aria-label={`${platformName(platform)} rating from ${values[0]} to ${values.at(-1)}. Use the left and right arrow keys to read each day.`}
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-accent">
            <defs>
              <linearGradient id="rating-line" gradientUnits="userSpaceOnUse" x1={PAD.left} x2={width} y1="0" y2="0"><stop offset="0" stopColor="#f9a825" /><stop offset="1" stopColor="#d9480f" /></linearGradient>
              <linearGradient id="rating-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f97316" stopOpacity=".24" /><stop offset="1" stopColor="#f97316" stopOpacity="0" /></linearGradient>
              <pattern id="rating-dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="#78350f" fillOpacity=".16" /></pattern>
            </defs>
            <rect x={PAD.left} y="0" width={Math.max(0, width - PAD.left - PAD.right)} height={floor} fill="url(#rating-dots)" />
            {gridLines.map((value) => (
              <g key={value}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke="#78350f" strokeOpacity=".14" strokeDasharray="4 8" />
                <text x={PAD.left - 10} y={y(value) + 4} textAnchor="end" className="fill-muted text-[11px]">{Math.round(value)}</text>
              </g>
            ))}
            {ticks.map((tick, i) => (
              <text key={tick} x={x(tick)} y={HEIGHT - 8} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="fill-muted text-[11px]">{date(tick)}</text>
            ))}
            {points.length > 1 && <path d={`${line} L${x(points.at(-1)!.date)},${floor} L${x(points[0].date)},${floor} Z`} fill="url(#rating-fill)" />}
            <path d={line} fill="none" stroke="url(#rating-line)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" style={{ filter: "drop-shadow(0 8px 10px rgb(226 86 27 / 45%))" }} />
            {marked.map((i) => <circle key={i} cx={x(points[i].date)} cy={y(points[i].rating)} r="6" fill="#e2561b" stroke="#fff" strokeWidth="2" />)}
            {current && (
              <g>
                <line x1={x(current.date)} x2={x(current.date)} y1="0" y2={floor} stroke="#e2561b" strokeDasharray="4 4" />
                <circle cx={x(current.date)} cy={y(current.rating)} r="7" fill="#370e13" stroke="#fff" strokeWidth="2" />
              </g>
            )}
            <rect x={PAD.left} y="0" width={Math.max(0, width - PAD.left - PAD.right)} height={floor} fill="transparent" onPointerMove={move} onPointerLeave={() => setActive(undefined)} />
          </svg>
        )}
        {current && (
          <div role="status" className="pointer-events-none absolute top-1 z-10 max-w-56 rounded-xl border border-white bg-cream-high px-3 py-2 text-xs text-ink shadow-lg"
            style={x(current.date) > width * 0.6 ? { right: width - x(current.date) + 12 } : { left: x(current.date) + 12 }}>
            <p className="text-muted">{date(current.date, true)}</p>
            <p className="text-base font-bold tabular-nums">{current.rating.toLocaleString()}</p>
            {contest && <p className="mt-1 border-t border-line pt-1 [overflow-wrap:anywhere]">{contest.name}{contest.rank ? ` · rank ${contest.rank.toLocaleString()}` : ""}</p>}
          </div>
        )}
      </div>
      {children}
    </BentoCard>
  );
}
