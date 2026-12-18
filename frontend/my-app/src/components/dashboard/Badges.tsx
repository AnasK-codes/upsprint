"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Flame, Layers, Lock, Medal, Trophy, TrendingUp, type LucideIcon } from "lucide-react";
import { api, ApiError, type BadgeInfo } from "@/services/api";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

const icons: Record<string, LucideIcon> = { flame: Flame, check: Check, layers: Layers, trophy: Trophy, "trending-up": TrendingUp, medal: Medal };

function Badge({ badge, earned, awardedAt }: { badge: BadgeInfo; earned: boolean; awardedAt?: string }) {
  const Icon = earned ? icons[badge.icon] ?? Medal : Lock;
  return (
    <li className={cn("flex items-start gap-3 rounded-2xl p-3 solar-inset", !earned && "opacity-70")}>
      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-xl", earned ? "bg-solar-heat/15 text-solar-heat" : "bg-line/60 text-muted")}><Icon className="size-5" /></span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{badge.name}{!earned && <span className="sr-only"> (locked)</span>}</p>
        <p className="text-xs text-muted">{badge.description}</p>
        {awardedAt && <p className="mt-0.5 text-xs text-muted">Earned {new Date(awardedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p>}
      </div>
    </li>
  );
}

function BadgesPanel({ userId, owner }: { userId: number; owner: boolean }) {
  const query = useQuery({ queryKey: ["badges", userId], queryFn: ({ signal }) => api.getBadges(userId, signal), staleTime: 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1 });
  const data = query.data;
  // A public viewer of someone with no badges (or a hidden profile) sees nothing rather than an empty box.
  if (!owner && (query.isError || (data && !data.earned.length))) return null;
  return (
    <section aria-labelledby="panel-badges" className="solar-panel min-w-0 p-4 sm:p-5">
      <div className="mb-3">
        <h3 id="panel-badges" className="font-display text-lg font-bold text-ink">Badges</h3>
        <p className="text-xs text-muted">{owner ? "Earned from your verified platforms. Locked badges show what to aim for." : "Earned from verified platforms."}</p>
      </div>
      {query.isPending ? <Skeleton className="h-24 rounded-2xl" />
        : query.isError || !data ? <p role="alert" className="text-sm text-danger">Couldn’t load badges. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>
        : (
          <div className="grid gap-3">
            {data.earned.length ? <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{data.earned.map((badge) => <Badge key={badge.code} badge={badge} earned awardedAt={badge.awardedAt} />)}</ul>
              : <p className="text-sm text-muted">No badges yet. They appear after your next sync once you qualify.</p>}
            {owner && data.locked.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-sm font-semibold text-ink">Locked ({data.locked.length})</summary>
                <ul className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{data.locked.map((badge) => <Badge key={badge.code} badge={badge} earned={false} />)}</ul>
              </details>
            )}
          </div>
        )}
    </section>
  );
}

export default BadgesPanel;
/** For pages that are not already inside the dashboard's query provider. */
export function StandaloneBadges(props: { userId: number; owner: boolean }) {
  return <LeaderboardQueryProvider><BadgesPanel {...props} /></LeaderboardQueryProvider>;
}
