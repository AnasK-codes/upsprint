"use client";

// The charts that need recharts, kept apart so the library loads only where a chart is drawn.
import { useState } from "react";
import { Pie, PieChart, Sector, type PieSectorShapeProps, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useInView } from "framer-motion";
import { useAnimate } from "@/components/leaderboard/Flair";
import type { ProgressData } from "@/services/api";
import { cn } from "@/utils/cn";
import { difficultyColors, useWidth } from "./charts";
import type { DifficultyPoint } from "./derive";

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
