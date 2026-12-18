import { ArrowDown, ArrowUp, Flame } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { CoderAvatar } from "@/components/CoderAvatar";
import type { GroupMetric, LeaderboardEntry } from "@/services/api";
import { platformName } from "@/utils/platforms";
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

export const LeaderboardRow = memo(function LeaderboardRow({ entry, metric, highlighted, change, platform, showPlatforms, valueLabel }: {
  entry: LeaderboardEntry;
  metric: BoardMetric;
  highlighted: boolean;
  change?: RankChange;
  platform?: string;
  showPlatforms: boolean;
  valueLabel: string;
}) {
  const { name, id, avatarUrl, accounts, handle } = entry.user;
  const displayName = name || handle || "Anonymous";
  const badges = Array.from(new Set([
    ...(accounts ?? []).map((account) => account.platform),
    ...(entry.scoreType && entry.scoreType !== "normalized" ? [entry.scoreType] : platform ? [platform] : []),
  ]));
  const delta = change?.after === entry.rank ? change.before - change.after : 0;
  const streakMetric = metric === "streak" || metric === "leetcode_streak";
  const streak = streakMetric ? boardValue(entry, metric) : entry.currentStreak;
  const broken = streakMetric && streak === 0 && !!entry.totalActiveDays;

  return (
    <tr role="row" aria-current={highlighted ? "true" : undefined} className={cn(
      "grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 sm:table-row sm:p-0",
      "solar-row sm:rounded-none sm:border-x-0 sm:border-t-0 sm:bg-transparent",
      highlighted && "sm:!bg-[linear-gradient(90deg,rgb(255_222_160/75%),rgb(255_238_205/55%))]",
    )}>
      <td role="cell" className="col-start-1 row-start-1 whitespace-nowrap text-sm font-semibold tabular-nums sm:px-5 sm:py-3">
        <RankBadge rank={entry.rank} />
        {delta !== 0 && (
          <span role="img" className={cn("flex items-center gap-0.5 text-xs", delta > 0 ? "text-success" : "text-danger")}
            aria-label={`Rank moved ${delta > 0 ? "up" : "down"} ${Math.abs(delta)}`}>
            {delta > 0 ? <ArrowUp aria-hidden="true" size={12} /> : <ArrowDown aria-hidden="true" size={12} />}
            <span aria-hidden="true">{Math.abs(delta)}</span>
          </span>
        )}
      </td>
      <td role="cell" className="col-start-2 row-start-1 min-w-0 sm:px-5 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <CoderAvatar name={displayName} url={avatarUrl} className="hidden min-[370px]:flex" />
          <div className="min-w-0">
            <Link id={`board-coder-${id}`} href={`/user/${id}`} className={cn(profileLink, "block scroll-mt-28 scroll-mb-20 break-words text-sm")}>
              {displayName}{highlighted && <span className="ml-1 font-normal text-muted">(you)</span>}
            </Link>
            {handle && handle !== displayName && <span className="block truncate text-xs text-muted">@{handle}</span>}
            {badges.length > 0 && <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
              {badges.map((slug) => <Badge key={slug} variant="secondary" className="px-1.5 py-0.5 text-xs">{platformName(slug)}</Badge>)}
            </div>}
          </div>
        </div>
      </td>
      {showPlatforms && <td role="cell" className="hidden sm:table-cell sm:px-5 sm:py-3">
        {badges.length > 0 ? <div className="flex flex-wrap gap-1">
          {badges.map((slug) => <Badge key={slug} variant="secondary">{platformName(slug)}</Badge>)}
        </div> : <span className="text-sm text-muted" aria-label="Platform data unavailable">—</span>}
      </td>}
      <td role="cell" className="col-start-3 row-start-1 text-right sm:px-5 sm:py-3">
        <span className="block text-xs text-muted sm:hidden">{valueLabel}</span>
        <span className="inline-flex items-center justify-end gap-1.5 font-semibold tabular-nums">
          {streakMetric && <Flame size={15} aria-hidden="true" className={streak ? "text-warning" : "text-muted"} />}
          {formatBoardValue(entry, metric)}{streakMetric && <span className="sr-only"> days</span>}
        </span>
        {broken && <span className="block text-xs text-muted">Streak ended</span>}
        {!streakMetric && !!streak && <span className="flex items-center justify-end gap-1 text-xs text-muted"><Flame size={12} aria-hidden="true" className="text-warning" />{streak} days</span>}
      </td>
    </tr>
  );
});
