"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { TiltedCard } from "@/components/ui/tilted-card";
import { motion } from "framer-motion";
import { PodiumConfetti, RoyalCrown, useAnimate } from "@/components/leaderboard/Flair";
import { Flame } from "lucide-react";
import type { LeaderboardEntry } from "@/services/api";
import { CoderAvatar } from "@/components/CoderAvatar";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { formatBoardValue, LeaderboardRow, type BoardMetric, type RankChange } from "./LeaderboardRow";
import { cn } from "@/utils/cn";

/** Gold, silver and bronze treatments, chosen by rank. */
const medals = [
  { frame: "from-[#ffe58a] via-[#f5a524] to-[#ffd45a]", face: "from-[#fffdf3] via-[#fff1c2] to-[#ffdc80]", glow: "bg-[#ffc53d]/70", coin: "from-[#ffdc5e] to-[#e08a00]", step: "from-[#ffc53d] to-[#dd8800]", top: "bg-[#ffe08a]", plaque: "bg-accent text-on-accent", shadow: "shadow-[0_24px_40px_-18px_rgb(217_119_6/70%)]" },
  { frame: "from-[#ffffff] via-[#aab2c2] to-[#e7ebf2]", face: "from-[#ffffff] via-[#f6f3f1] to-[#e3e2e8]", glow: "bg-[#c3cbdc]/80", coin: "from-[#e3e7ee] to-[#8b93a6]", step: "from-[#c9ced9] to-[#99a1b3]", top: "bg-[#e9ecf2]", plaque: "bg-white/80 text-ink", shadow: "shadow-[0_20px_34px_-20px_rgb(80_90_120/65%)]" },
  { frame: "from-[#ffd2ab] via-[#c96a2b] to-[#f7b184]", face: "from-[#fffaf5] via-[#ffe6d3] to-[#ffc9a2]", glow: "bg-[#f59e5b]/60", coin: "from-[#f9b076] to-[#bd5414]", step: "from-[#f09a5a] to-[#c2611f]", top: "bg-[#ffc59a]", plaque: "bg-white/80 text-ink", shadow: "shadow-[0_20px_34px_-20px_rgb(180_83_9/65%)]" },
];

export function LeaderboardPodium({ rows, metric, label, action }: { rows: LeaderboardEntry[]; metric: BoardMetric; label: string; action?: ReactNode }) {
  const leaders = rows.filter(({ position, rank }) => (position ?? rank) <= 3).slice(0, 3);
  const animate = useAnimate();
  if (!leaders.length) return null;
  const three = leaders.length === 3;
  return (
    <section aria-labelledby="podium-heading" className="relative">
      {animate && <PodiumConfetti />}
      <div className="rise mb-10 flex flex-wrap items-center justify-between gap-3 [--d:0.2s]">
        <h2 id="podium-heading" className="flex items-center gap-3 text-2xl font-bold tracking-tight text-ink">
          <span aria-hidden className="h-7 w-1.5 rounded-full bg-gradient-to-b from-[#f9a825] to-[#e2561b]" />Top Rankings
        </h2>
        {action}
      </div>
      <ol className={cn("grid grid-cols-1 items-end gap-5 sm:gap-4 lg:gap-7", leaders.length > 1 && "sm:grid-cols-3", leaders.length === 1 && "mx-auto max-w-sm")}>
        {leaders.map((entry, index) => {
          const { handle } = entry.user;
          const name = entry.user.name || handle || "Anonymous";
          const place = Math.min(Math.max(entry.rank, 1), 3);
          const medal = medals[place - 1];
          const first = place === 1;
          return (
            <motion.li key={entry.user.id} initial={false}
              // Cards rise in one after another: third, second, then first.
              animate={animate ? { y: [56, 0], opacity: [0, 1] } : undefined}
              transition={{ type: "spring", stiffness: 160, damping: 16, delay: 0.25 + (2 - index) * 0.14 }}
              className={cn("relative min-w-0", three && ["sm:order-2", "sm:order-1", "sm:order-3"][index])}>
              {first && <RoyalCrown className="absolute -top-9 left-1/2 z-10 h-14 w-[4.4rem] -translate-x-1/2 drop-shadow-[0_6px_10px_rgb(180_95_0/45%)] motion-safe:animate-[crown-float_3s_ease-in-out_infinite]" />}
              <TiltedCard>
                <Link href={`/user/${entry.user.id}`} className={cn("block h-full rounded-panel bg-gradient-to-br p-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", medal.frame, medal.shadow)}>
                  <span className={cn("relative flex h-full min-w-0 items-center gap-3 overflow-hidden rounded-[calc(var(--radius-panel)-2px)] bg-gradient-to-b px-4 py-4 sm:flex-col sm:gap-0 sm:px-3 sm:text-center lg:px-5", medal.face, first ? "sm:pt-10 sm:pb-6" : "sm:pt-6 sm:pb-5")}>
                    {/* Slowly turning sun rays behind the champion, a soft halo behind the others. */}
                    {first && <span aria-hidden className="absolute top-24 left-1/2 hidden size-[30rem] -translate-x-1/2 -translate-y-1/2 sm:block">
                      <span className="block size-full rounded-full bg-[repeating-conic-gradient(rgb(245_165_36/16%)_0_9deg,transparent_9deg_20deg)] [mask-image:radial-gradient(circle,#000_10%,transparent_65%)] motion-safe:animate-[spin_24s_linear_infinite]" />
                    </span>}
                    <span aria-hidden className={cn("absolute top-10 left-1/2 hidden size-28 -translate-x-1/2 rounded-full blur-2xl sm:block", medal.glow)} />
                    {first && <span aria-hidden className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/55 blur-md motion-safe:animate-[sheen_4.5s_ease-in-out_infinite] motion-reduce:hidden" />}

                    <span className="relative shrink-0 sm:mb-5">
                      <span className={cn("block rounded-full bg-gradient-to-br p-1 shadow-lg", medal.frame)}>
                        <CoderAvatar name={name} url={entry.user.avatarUrl} size={96} className={cn("size-14 ring-2 ring-white", first ? "sm:size-24 sm:text-2xl" : "sm:size-20 sm:text-xl")} />
                      </span>
                      <span className={cn("absolute -bottom-2 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full border-2 border-white bg-gradient-to-br font-display text-sm font-extrabold text-white shadow-md sm:-bottom-3.5 sm:size-9 sm:text-base", medal.coin)}>{entry.rank}</span>
                    </span>
                    <span className="relative min-w-0 flex-1 sm:w-full sm:flex-none">
                      <span className={cn("block truncate font-bold text-ink", first && "sm:text-lg")} title={name}>{name}</span>
                      {handle && handle !== name && <span className="block truncate text-sm text-muted">@{handle}</span>}
                    </span>
                    <span className={cn("relative flex shrink-0 flex-col items-center rounded-2xl px-3 py-1.5 shadow-sm sm:mt-3 sm:min-w-32 sm:px-5 sm:py-2", medal.plaque)}>
                      <span className={cn("inline-flex items-center gap-1 font-display text-lg leading-tight font-extrabold tabular-nums", first ? "sm:text-3xl" : "sm:text-2xl")}>
                        {(metric === "streak" || metric === "leetcode_streak") && <Flame size={16} aria-hidden="true" className="text-warning" />}
                        {formatBoardValue(entry, metric)}
                      </span>
                      <span className="text-[0.625rem] font-bold tracking-widest uppercase opacity-75">{label}</span>
                    </span>
                  </span>
                </Link>
              </TiltedCard>
              <span aria-hidden className="relative mt-2 hidden sm:block">
                <span className={cn("mx-2 block h-3 rounded-t-xl [clip-path:polygon(5%_0,95%_0,100%_100%,0_100%)]", medal.top)} />
                <span className={cn("grid place-items-center rounded-b-xl bg-gradient-to-b font-display text-2xl font-extrabold text-white/85 shadow-[0_16px_22px_-12px_rgb(120_53_15/55%)] [text-shadow:0_2px_3px_rgb(0_0_0/25%)]", medal.step, ["h-16", "h-11", "h-8"][place - 1])}>{entry.rank}</span>
              </span>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

const bone = "rounded-full bg-ink/10 motion-safe:animate-[board-shimmer_1.4s_ease-in-out_infinite]";

/** Loading placeholder that mirrors the podium and row layout so the page does not jump when data arrives. */
export function BoardSkeleton() {
  return (
    <div role="status" aria-label="Loading rankings" className="grid gap-5">
      <div aria-hidden="true" className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3 sm:gap-4">
        {[0, 1, 2].map((index) => (
          <div key={index} style={{ animationDelay: `${index * 90}ms` }}
            className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 solar-panel px-4 py-3 sm:grid-cols-1 sm:justify-items-center sm:gap-3", index === 1 ? "sm:order-first sm:py-8" : "sm:py-5")}>
            <span className={cn(bone, "h-5 w-8")} />
            <span className="flex min-w-0 items-center gap-2 sm:flex-col">
              <span className={cn(bone, "size-8 sm:size-14")} />
              <span className={cn(bone, "h-4 w-24")} />
            </span>
            <span className={cn(bone, "h-6 w-14")} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="grid gap-2">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="flex items-center gap-3 solar-inset px-4 py-3" style={{ opacity: 1 - index * 0.1 }}>
            <span className={cn(bone, "h-4 w-7")} />
            <span className={cn(bone, "size-8")} />
            <span className={cn(bone, "h-4", ["w-40", "w-32", "w-44", "w-28", "w-36", "w-32"][index])} />
            <span className={cn(bone, "ml-auto h-4 w-14")} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LeaderboardTable({ rows, metric, label, viewerId, changes, footer }: {
  rows: LeaderboardEntry[];
  metric: BoardMetric;
  label: string;
  viewerId?: number;
  changes?: ReadonlyMap<number, RankChange>;
  footer?: ReactNode;
}) {
  if (!rows.length) return (
    <div className="grid gap-3">
      <Empty className="solar-inset">
        <EmptyHeader>
          <EmptyTitle>No ranked coders yet</EmptyTitle>
          <EmptyDescription>Try a different filter or ranking metric.</EmptyDescription>
        </EmptyHeader>
      </Empty>
      {footer}
    </div>
  );
  // Not every board sends streaks, and a dash for a missing value would read as "no streak".
  const showStreak = metric !== "streak" && metric !== "leetcode_streak" && rows.some(({ currentStreak }) => currentStreak !== undefined);
  const head = "border-b border-line/60 px-5 py-4";
  return (
    <div className="rise max-sm:grid max-sm:gap-3 sm:solar-panel sm:overflow-clip [--d:0.6s]">
      <table role="table" className="block w-full text-left sm:table sm:border-separate sm:border-spacing-0">
        <caption className="sr-only">Ranked coders by {label.toLowerCase()}</caption>
        <thead role="rowgroup" className="sr-only sm:not-sr-only sm:sticky sm:top-[4.75rem] sm:z-10 sm:table-header-group [&_th]:bg-[#fff1d8]">
          <tr role="row" className="text-xs font-bold tracking-wider text-muted uppercase">
            <th role="columnheader" scope="col" className={cn(head, "w-20 text-center")}>Rank</th>
            <th role="columnheader" scope="col" className={head}>Coder</th>
            <th role="columnheader" scope="col" className={cn(head, "text-right whitespace-nowrap")}>{label}</th>
            {showStreak && <th role="columnheader" scope="col" className={head}>Streak</th>}
            <th role="columnheader" scope="col" className={cn(head, "text-right whitespace-nowrap")} title="Movement seen while this page has been open">Rank change</th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="board-rows grid gap-2 sm:table-row-group sm:[&_tr:not(:last-child)>td]:border-b sm:[&_tr>td]:border-line">
          {rows.map((entry) => <LeaderboardRow key={entry.user.id} entry={entry} metric={metric} highlighted={entry.user.id === viewerId} change={changes?.get(entry.user.id)} showStreak={showStreak} valueLabel={label} />)}
        </tbody>
      </table>
      {footer}
    </div>
  );
}
