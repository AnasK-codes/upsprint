import Link from "next/link";
import { Crown, Flame } from "lucide-react";
import type { LeaderboardEntry } from "@/services/api";
import { CoderAvatar } from "@/components/CoderAvatar";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBoardValue, LeaderboardRow, type BoardMetric, type RankChange } from "./LeaderboardRow";
import { cn } from "@/utils/cn";

export function LeaderboardPodium({ rows, metric, label }: { rows: LeaderboardEntry[]; metric: BoardMetric; label: string }) {
  const leaders = rows.filter(({ position, rank }) => (position ?? rank) <= 3).slice(0, 3);
  if (!leaders.length) return null;
  return (
    <section aria-labelledby="podium-heading">
      <h2 id="podium-heading" className="mb-3 text-lg font-semibold tracking-tight text-ink">Top ranks</h2>
      <ol className={cn("grid grid-cols-1 items-end gap-2 sm:gap-3", leaders.length > 1 && "sm:grid-cols-3")}>
        {leaders.map((entry, index) => {
          const name = entry.user.name || entry.user.handle || "Anonymous";
          return (
            <li key={entry.user.id} className={cn("min-w-0", leaders.length === 3 && index === 0 && "sm:order-2", leaders.length === 3 && index === 1 && "sm:order-1", leaders.length === 3 && index === 2 && "sm:order-3")}>
              <Link href={`/user/${entry.user.id}`} className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-panel border border-line px-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:grid-cols-1 sm:justify-items-center sm:gap-2 sm:text-center", entry.rank === 1 ? "bg-accent-soft text-accent hover:border-accent sm:py-6" : "bg-surface text-muted hover:border-accent sm:py-4")}>
                <span className="flex items-center gap-1 text-sm font-semibold tabular-nums">
                  {entry.rank === 1 && <Crown size={15} aria-hidden="true" />}<span>#{entry.rank}</span>
                </span>
                <span className="flex min-w-0 items-center gap-2 sm:flex-col">
                  <CoderAvatar name={name} url={entry.user.avatarUrl} size={44} className="size-8 sm:size-11" />
                  <span className="truncate font-semibold text-ink sm:max-w-full">{name}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium tabular-nums text-ink" title={label}>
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

export function BoardSkeleton() {
  return (
    <div role="status" aria-label="Loading rankings" className="space-y-3">
      <div aria-hidden="true" className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((index) => <Skeleton key={index} className="h-24 rounded-panel sm:h-32" />)}
      </div>
      {[1, 2, 3, 4].map((index) => <Skeleton key={index} className="h-12 rounded-control" />)}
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
    <Empty className="border border-line bg-surface">
      <EmptyHeader>
        <EmptyTitle>No ranked coders yet</EmptyTitle>
        <EmptyDescription>Try a different filter or ranking metric.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
  const showPlatforms = !!platform || rows.some(({ user, scoreType }) =>
    !!user.accounts?.length || (!!scoreType && scoreType !== "normalized"));
  return (
    <table role="table" className="block w-full text-left sm:table sm:border-separate sm:border-spacing-0 sm:rounded-panel sm:border sm:border-line sm:bg-surface">
      <caption className="sr-only">Ranked coders by {label.toLowerCase()}</caption>
      <thead role="rowgroup" className="sr-only sm:not-sr-only sm:sticky sm:top-16 sm:z-10 sm:table-header-group">
        <tr role="row" className="bg-canvas text-sm font-medium text-muted">
          <th role="columnheader" scope="col" className="w-24 rounded-tl-panel border-b border-line px-5 py-3 font-medium">Rank</th>
          <th role="columnheader" scope="col" className="border-b border-line px-5 py-3 font-medium">Coder</th>
          {showPlatforms && <th role="columnheader" scope="col" className="hidden border-b border-line px-5 py-3 font-medium sm:table-cell">Platforms</th>}
          <th role="columnheader" scope="col" className="rounded-tr-panel border-b border-line px-5 py-3 text-right font-medium">{label}</th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="grid gap-2 sm:table-row-group sm:[&_tr:not(:last-child)>td]:border-b sm:[&_tr>td]:border-line">
        {rows.map((entry) => <LeaderboardRow key={entry.user.id} entry={entry} metric={metric} highlighted={entry.user.id === viewerId} change={changes?.get(entry.user.id)} platform={platform} showPlatforms={showPlatforms} valueLabel={label} />)}
      </tbody>
    </table>
  );
}
