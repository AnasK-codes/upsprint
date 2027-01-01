"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { useReveal } from "./bento";
import { Flame, Trophy } from "lucide-react";
import { useAnimate } from "@/components/leaderboard/Flair";
import { cn } from "@/utils/cn";

export type WeekDay = { date: string; count: number | null };

const weekday = (iso: string, style: "short" | "long") =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { weekday: style, timeZone: "UTC" });

export function Ring({ value, max, size = 140, stroke = 14, label, children }: {
  value: number; max: number; size?: number; stroke?: number; label: string; children: React.ReactNode;
}) {
  const animate = useAnimate();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div ref={ref} role="img" aria-label={label} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} stroke="rgb(120 53 15 / 11%)" />
        {share > 0 && <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} strokeLinecap="round" stroke="#e2561b"
          strokeDasharray={length} initial={false} animate={{ strokeDashoffset: animate && !inView ? length : length * (1 - share) }}
          transition={{ duration: animate ? 1.4 : 0, delay: animate ? 0.3 : 0, ease: "easeOut" }} />}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Streak hero with this week's problems as bars, after the "Learning Streak Tracker" card on 21st.dev. */
export function StreakCard({ current, longest, week, className }: { current: number; longest: number; week: WeekDay[]; className?: string }) {
  const animate = useAnimate();
  const max = Math.max(1, ...week.map((day) => day.count ?? 0));
  const total = week.reduce((sum, day) => sum + (day.count ?? 0), 0);
  const today = week.at(-1)?.count;
  const reveal = useReveal();
  return (
    <motion.section {...reveal} aria-labelledby="panel-streak" className={cn("group/streak relative flex min-w-0 md:transition-[translate,box-shadow] md:duration-300 md:hover:shadow-[0_26px_50px_-16px_rgb(87_32_9/70%)] md:motion-safe:hover:-translate-y-1 flex-col gap-5 overflow-hidden rounded-panel bg-[linear-gradient(140deg,#5a1a14,#370e13_55%,#7a2a10)] p-5 text-[#fff4e2] shadow-[0_18px_40px_-14px_rgb(87_32_9/55%)] sm:p-6", className)}>
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="panel-streak" className="text-sm font-semibold text-[#ffd9a8]">Current streak</h3>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-6xl leading-none font-extrabold tabular-nums">{current.toLocaleString()}</span>
            <Flame aria-hidden className="size-8 origin-bottom self-center fill-[#f9a825] text-[#ffd45a] md:motion-safe:group-hover/streak:animate-[flame-flicker_0.8s_ease-in-out_infinite]" />
            <span className="text-sm font-semibold text-[#ffd9a8]">day{current === 1 ? "" : "s"}</span>
          </p>
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-bold"><Trophy aria-hidden className="size-3.5 text-[#ffd45a]" />Best {longest.toLocaleString()} day{longest === 1 ? "" : "s"}</p>
      </div>
      <div className="relative mt-auto">
        <p className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-[#ffd9a8]">
          <span>Last 7 days · <strong className="text-[#fff4e2]">{total.toLocaleString()}</strong> problem{total === 1 ? "" : "s"}</span>
          <span>{today == null ? "No data for today" : today > 0 ? "Today counted" : "Nothing yet today"}</span>
        </p>
        <ul className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {week.map((day, index) => (
            <li key={day.date} className="group/day grid min-w-0 gap-1.5 text-center">
              <div className="relative flex h-24 items-end overflow-hidden rounded-xl bg-white/10 md:transition-[translate,background-color] md:duration-200 md:group-hover/day:bg-white/20 md:motion-safe:group-hover/day:-translate-y-1.5">
                {day.count !== null && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1.5 z-10 mx-auto hidden w-fit rounded-full bg-[#370e13] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#fff4e2] opacity-0 transition-opacity duration-200 md:block md:group-hover/day:opacity-100">{day.count.toLocaleString()}</span>
                )}
                <motion.span aria-hidden className={cn("block w-full rounded-xl", index === week.length - 1 ? "bg-[linear-gradient(#ffd45a,#f9a825)]" : "bg-[linear-gradient(#fff4e2,#ffd9a8)]")}
                  style={{ height: day.count ? `${Math.max(10, (day.count / max) * 100)}%` : 0, transformOrigin: "bottom" }}
                  initial={false} animate={animate ? { scaleY: [0, 1] } : undefined} transition={{ duration: 0.6, delay: index * 0.07, ease: "easeOut" }} />
              </div>
              <span aria-hidden className="truncate text-[11px] text-[#ffd9a8]">{index === week.length - 1 ? "Today" : weekday(day.date, "short")}</span>
              <span className="sr-only">{weekday(day.date, "long")}: {day.count === null ? "no data" : `${day.count} problem${day.count === 1 ? "" : "s"}`}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.section>
  );
}
