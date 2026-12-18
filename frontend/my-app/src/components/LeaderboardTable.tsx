import Link from "next/link";
import { Crown, Flame } from "lucide-react";
import type { LeaderboardEntry } from "@/services/api";
import { CoderAvatar } from "@/components/CoderAvatar";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { formatBoardValue, LeaderboardRow, type BoardMetric, type RankChange } from "./LeaderboardRow";
import { cn } from "@/utils/cn";
import { RankBadge } from "@/components/RankBadge";

export function LeaderboardPodium({ rows, metric, label }: { rows: LeaderboardEntry[]; metric: BoardMetric; label: string }) {
  const leaders = rows.filter(({ position, rank }) => (position ?? rank) <= 3).slice(0, 3);
  if (!leaders.length) return null;
  return (
    <section aria-labelledby="podium-heading">
      <h2 id="podium-heading" className="mb-3 text-xl font-bold tracking-tight text-ink">Top ranks</h2>
      <ol className={cn("grid grid-cols-1 items-end gap-3 sm:gap-4", leaders.length > 1 && "sm:grid-cols-3", leaders.length === 1 && "mx-auto max-w-sm")}>
        {leaders.map((entry, index) => {
          const name = entry.user.name || entry.user.handle || "Anonymous";
          return (
            <li key={entry.user.id} className={cn("min-w-0", leaders.length === 3 && index === 0 && "sm:order-2", leaders.length === 3 && index === 1 && "sm:order-1", leaders.length === 3 && index === 2 && "sm:order-3")}>
              <Link href={`/user/${entry.user.id}`} className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 solar-panel px-4 py-3 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:grid-cols-1 sm:justify-items-center sm:gap-2.5 sm:text-center", entry.rank === 1 ? "bg-[linear-gradient(145deg,#ffe9b8,#ffd08a)] sm:py-8" : "sm:py-5")}>
                <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                  <RankBadge rank={entry.rank} />{entry.rank === 1 && <Crown size={17} aria-label="Top coder" className="fill-[#f5a524] text-[#f5a524]" />}
                </span>
                <span className="flex min-w-0 items-center gap-2 sm:flex-col">
                  <CoderAvatar name={name} url={entry.user.avatarUrl} size={56} className="size-8 ring-2 ring-white/80 sm:size-14" />
                  <span className="truncate font-semibold text-ink sm:max-w-full">{name}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold tabular-nums text-ink sm:text-2xl" title={label}>
                  {(metric === "streak" || metric === "leetcode_streak") && <Flame size={14} aria-hidden="true" className="text-warning" />}
                  {formatBoardValue(entry, metric)}<span className="sr-only"> {label}</span>
                </span>
              </Link>
            </li>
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

export default function LeaderboardTable({ rows, metric, label, viewerId, changes, platform }: {
  rows: LeaderboardEntry[];
  metric: BoardMetric;
  label: string;
  viewerId?: number;
  changes?: ReadonlyMap<number, RankChange>;
  platform?: string;
}) {
  if (!rows.length) return (
    <Empty className="solar-inset">
      <EmptyHeader>
        <EmptyTitle>No ranked coders yet</EmptyTitle>
        <EmptyDescription>Try a different filter or ranking metric.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
  const showPlatforms = !!platform || rows.some(({ user, scoreType }) =>
    !!user.accounts?.length || (!!scoreType && scoreType !== "normalized"));
  return (
    <table role="table" className="block w-full text-left sm:table sm:border-separate sm:border-spacing-0 sm:solar-panel">
      <caption className="sr-only">Ranked coders by {label.toLowerCase()}</caption>
      <thead role="rowgroup" className="sr-only sm:not-sr-only sm:sticky sm:top-[4.75rem] sm:z-10 sm:table-header-group [&_th]:bg-[#fff1d8] [&_th:first-child]:rounded-tl-[1.7rem] [&_th:last-child]:rounded-tr-[1.7rem]">
        <tr role="row" className="text-sm font-medium text-muted">
          <th role="columnheader" scope="col" className="w-24 border-b border-line/60 px-5 py-3 font-medium">Rank</th>
          <th role="columnheader" scope="col" className="border-b border-line/60 px-5 py-3 font-medium">Coder</th>
          {showPlatforms && <th role="columnheader" scope="col" className="hidden border-b border-line px-5 py-3 font-medium sm:table-cell">Platforms</th>}
          <th role="columnheader" scope="col" className="border-b border-line/60 px-5 py-3 text-right font-medium">{label}</th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="grid gap-2 sm:table-row-group sm:[&_tr:not(:last-child)>td]:border-b sm:[&_tr>td]:border-line">
        {rows.map((entry) => <LeaderboardRow key={entry.user.id} entry={entry} metric={metric} highlighted={entry.user.id === viewerId} change={changes?.get(entry.user.id)} platform={platform} showPlatforms={showPlatforms} valueLabel={label} />)}
      </tbody>
    </table>
  );
}
