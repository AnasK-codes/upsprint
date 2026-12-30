"use client";

import { useQuery } from "@tanstack/react-query";
import { Award, Check, Flame, Layers, Lock, Medal, Trophy, TrendingUp, type LucideIcon } from "lucide-react";
import { api, ApiError, type BadgeInfo } from "@/services/api";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { TilesSkeleton } from "@/components/skeletons";
import { cn } from "@/utils/cn";
import { BentoCard } from "./bento";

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
    <BentoCard name="Badges" Icon={Award} description={owner ? "Earned from your verified platforms. Locked badges show what to aim for." : "Earned from verified platforms."}>
      {query.isPending ? <TilesSkeleton label="Loading badges" />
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
    </BentoCard>
  );
}

export default BadgesPanel;
/** For pages that are not already inside the dashboard's query provider. */
export function StandaloneBadges(props: { userId: number; owner: boolean }) {
  return <LeaderboardQueryProvider><BadgesPanel {...props} /></LeaderboardQueryProvider>;
}
