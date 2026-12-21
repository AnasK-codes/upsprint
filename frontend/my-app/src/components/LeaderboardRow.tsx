import { ArrowDown, ArrowUp, Flame } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { CoderAvatar } from "@/components/CoderAvatar";
import type { GroupMetric, LeaderboardEntry } from "@/services/api";
import { cn } from "@/utils/cn";
import { RankBadge } from "@/components/RankBadge";

export type BoardMetric = GroupMetric | "streak";
export type RankChange = { before: number; after: number };

export function boardValue(entry: LeaderboardEntry, metric: BoardMetric) {
  if (metric === "streak") return entry.currentStreak ?? 0;
  if (metric === "leetcode_streak") return entry.score ?? entry.currentStreak ?? 0;
  return entry.score;
}

export function formatBoardValue(entry: LeaderboardEntry, metric: BoardMetric) {
  const value = boardValue(entry, metric);
  if (value === undefined) return "—";
  const score = metric === "score" && (!entry.scoreType || entry.scoreType === "normalized");
  return value.toLocaleString("en", { minimumFractionDigits: score ? 2 : 0, maximumFractionDigits: score ? 2 : 0 });
}

const profileLink = "min-w-0 rounded-sm font-semibold text-ink underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const LeaderboardRow = memo(function LeaderboardRow({ entry, metric, highlighted, change, showStreak, valueLabel }: {
  entry: LeaderboardEntry;
  metric: BoardMetric;
  highlighted: boolean;
  change?: RankChange;
  showStreak: boolean;
  valueLabel: string;
}) {
  const { name, id, avatarUrl, handle } = entry.user;
  const displayName = name || handle || "Anonymous";
  const delta = change?.after === entry.rank ? change.before - change.after : 0;
  const streakMetric = metric === "streak" || metric === "leetcode_streak";
  const streak = streakMetric ? boardValue(entry, metric) : entry.currentStreak;
  const broken = streakMetric && streak === 0 && !!entry.totalActiveDays;
  const movement = delta !== 0 ? (
    <span role="img" className={cn("inline-flex items-center gap-1 text-sm font-semibold tabular-nums", delta > 0 ? "text-success" : "text-danger")}
      aria-label={`Rank moved ${delta > 0 ? "up" : "down"} ${Math.abs(delta)}`}>
      {delta > 0 ? <ArrowUp aria-hidden="true" size={14} /> : <ArrowDown aria-hidden="true" size={14} />}
      <span aria-hidden="true">{delta > 0 ? "+" : "-"}{Math.abs(delta)}</span>
    </span>
  ) : <span className="text-muted" aria-label="No change">—</span>;
  const streakText = streak ? (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap tabular-nums text-ink">
      <Flame size={15} aria-hidden="true" className="fill-[#f9a825] text-[#e2561b]" />{streak.toLocaleString()}d
    </span>
  ) : <span className="text-muted" aria-label="No current streak">—</span>;
  const cell = "sm:px-5 sm:py-3";

  return (
    <tr role="row" aria-current={highlighted ? "true" : undefined} className={cn(
      "grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-3 sm:table-row sm:p-0",
      "solar-row sm:rounded-none sm:border-x-0 sm:border-t-0 sm:bg-transparent sm:transition-colors sm:hover:bg-[#ffe9c4]/55",
      highlighted && "[&>td:first-child]:sm:shadow-[inset_4px_0_0_#e2561b] sm:!bg-[linear-gradient(90deg,rgb(255_222_160/75%),rgb(255_238_205/55%))]",
    )}>
      <td role="cell" className={cn("col-start-1 row-start-1 text-center", cell)}>
        <RankBadge rank={entry.rank} />
      </td>
      <td role="cell" className={cn("col-start-2 row-start-1 min-w-0 sm:w-full sm:max-w-0", cell)}>
        <div className="flex min-w-0 items-center gap-3">
          <CoderAvatar name={displayName} url={avatarUrl} size={40} className="hidden size-10 shadow-sm ring-2 ring-white min-[370px]:flex" />
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <Link id={`board-coder-${id}`} href={`/user/${id}`} className={cn(profileLink, "scroll-mt-28 scroll-mb-24 text-sm [overflow-wrap:anywhere]")}>
              {displayName}{highlighted && <span className="ml-1 font-normal text-muted">(you)</span>}
            </Link>
            {handle && handle !== displayName && <span className="min-w-0 truncate text-xs text-muted">@{handle}</span>}
          </div>
        </div>
      </td>
      <td role="cell" className={cn("col-start-3 row-start-1 text-right", cell)}>
        <span className="block text-xs text-muted sm:hidden">{valueLabel}</span>
        <span className="inline-flex items-center justify-end gap-1.5 font-display text-base font-extrabold tabular-nums text-ink">
          {streakMetric && <Flame size={15} aria-hidden="true" className={streak ? "text-warning" : "text-muted"} />}
          {formatBoardValue(entry, metric)}{streakMetric && <span className="sr-only"> days</span>}
        </span>
        {broken && <span className="block text-xs text-muted">Streak ended</span>}
      </td>
      {showStreak && <td role="cell" className={cn("col-start-2 row-start-2 max-sm:pl-0 min-[370px]:max-sm:pl-[3.25rem]", !streak && "max-sm:hidden", cell)}>{streakText}</td>}
      <td role="cell" className={cn("col-start-3 row-start-2 text-right", delta === 0 && "max-sm:hidden", cell)}>{movement}</td>
    </tr>
  );
});
