"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Flame, Minus, Target, Trophy, Zap } from "lucide-react";
import { api, ApiError, type ProgressData, type ProgressRange, type ProgressWindow } from "@/services/api";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { AtCoderGlyph, CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";
import { platformName } from "@/utils/platforms";
import Badges from "./Badges";
import Goals from "./Goals";
import { DifficultyChart, Heatmap, RatingChart, TopicRadar, difficultyColors, platformColor } from "./charts";
import { activityCoverage, combineDifficulty, percentChange, sumWindow } from "./derive";

const glyphs: Record<string, typeof LeetCodeGlyph> = { leetcode: LeetCodeGlyph, codeforces: CodeforcesGlyph, codechef: CodeChefGlyph, atcoder: AtCoderGlyph };
const ranges: Array<{ id: ProgressRange; label: string }> = [
  { id: "30d", label: "30 days" }, { id: "90d", label: "90 days" }, { id: "1y", label: "1 year" }, { id: "all", label: "All time" },
];
const rangeLabel: Record<ProgressRange, string> = { "30d": "the last 30 days", "90d": "the last 90 days", "1y": "the last year", all: "all time" };
const number = (value: number) => value.toLocaleString();

function Panel({ title, description, children, className, aside }: {
  title: string; description?: string; children: ReactNode; className?: string; aside?: ReactNode;
}) {
  const id = `panel-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("solar-panel min-w-0 p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={id} className="font-display text-lg font-bold text-ink">{title}</h3>
          {description && <p className="text-xs text-muted">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Unavailable({ children }: { children: ReactNode }) {
  return <p className="solar-inset flex min-h-28 items-center justify-center px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

function Trend({ value, unit = "", invert = false, label }: { value: number | null; unit?: string; invert?: boolean; label: string }) {
  if (value === null) return <span className="text-muted">{label}: no data yet</span>;
  const good = invert ? value < 0 : value > 0;
  const Icon = value === 0 ? Minus : value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-semibold", value === 0 ? "text-muted" : good ? "text-success" : "text-danger")}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{value > 0 ? "up" : value < 0 ? "down" : "unchanged"}</span>
      {value > 0 ? "+" : ""}{number(value)}{unit}
    </span>
  );
}

function Kpi({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint: ReactNode }) {
  return (
    <div className="solar-panel flex min-w-0 flex-col gap-1 p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted [&_svg]:size-4">{icon}{label}</p>
      <p className="font-display text-3xl font-extrabold tabular-nums text-ink sm:text-[2rem]">{value}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  );
}

function ChangeRow({ title, window, platforms, allSelected }: {
  title: string; window: ProgressWindow | null; platforms: string[]; allSelected: boolean;
}) {
  const sum = sumWindow(window, platforms);
  const activityChange = percentChange(sum.activity.current, sum.activity.previous);
  const ratingRows = platforms.filter((platform) => window?.byPlatform[platform] && sum.ratings[platform] !== null);
  return (
    <div className="solar-inset p-3">
      <h4 className="mb-2 text-sm font-bold text-ink">{title}</h4>
      {!window ? <p className="text-xs text-muted">No comparison yet.</p> : (
        <dl className="grid gap-1.5 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-muted">Problems</dt>
            <dd className="text-right tabular-nums"><strong className="text-ink">{number(sum.activity.current)}</strong>
              <span className="ml-1.5 text-xs text-muted">vs {number(sum.activity.previous)} before{activityChange !== null && activityChange !== 0 ? ` (${activityChange > 0 ? "+" : ""}${activityChange}%)` : ""}</span></dd>
          </div>
          {allSelected && (
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-muted">Active days</dt>
              <dd className="tabular-nums"><strong className="text-ink">{window.combined.activeDays.current}</strong>
                <span className="ml-1.5 text-xs text-muted">vs {window.combined.activeDays.previous} before</span></dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-muted">Total solved</dt>
            <dd className="tabular-nums"><Trend value={sum.solved} label="Total solved" /></dd>
          </div>
          {ratingRows.map((platform) => (
            <div key={platform} className="flex items-baseline justify-between gap-2">
              <dt className="text-muted">{platformName(platform)} rating</dt>
              <dd className="tabular-nums"><Trend value={sum.ratings[platform]} label="Rating" /></dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading progress" className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-panel" />)}</div>
      <Skeleton className="h-52 rounded-panel" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-80 rounded-panel" /><Skeleton className="h-80 rounded-panel" /></div>
    </div>
  );
}

function Dashboard({ userId, owner }: { userId: number; owner: boolean }) {
  const [range, setRange] = useState<ProgressRange>("90d");
  const [hidden, setHidden] = useState<string[]>([]);
  const query = useQuery({
    queryKey: ["progress", userId, range],
    queryFn: ({ signal }) => api.getProgress(userId, range, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  });
  const data = query.data;
  const linked = useMemo(() => data?.platforms.map((p) => p.platform) ?? [], [data]);
  const selected = linked.filter((platform) => !hidden.includes(platform));
  const everySelected = selected.length === linked.length;

  if (query.isPending) return <Loading />;
  if (query.isError || !data) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="solar-inset grid justify-items-center gap-3 px-6 py-12 text-center" role="alert">
        <h3 className="font-display text-xl font-bold text-ink">{missing ? "Progress is private" : "Couldn’t load progress"}</h3>
        <p className="max-w-md text-sm text-muted">{missing ? "This coder keeps their progress to private groups or hasn’t linked a verified account." : "Check your connection and try again."}</p>
        {!missing && <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>}
      </div>
    );
  }

  if (!data.platforms.length) {
    return (
      <div className="solar-inset grid justify-items-center gap-3 px-6 py-12 text-center">
        <Target className="size-8 text-accent" aria-hidden />
        <h3 className="font-display text-xl font-bold text-ink">{owner ? "Link a platform to see your progress" : "No linked platforms yet"}</h3>
        <p className="max-w-md text-sm text-muted">{owner
          ? "Connect LeetCode, Codeforces, CodeChef or AtCoder and your streaks, rating history and topic strengths will appear here."
          : "Charts appear once this coder links and verifies a platform."}</p>
        {owner && <Button asChild><Link href="/profile">Connect a platform</Link></Button>}
      </div>
    );
  }

  const activePlatforms = data.platforms.filter((platform) => selected.includes(platform.platform));
  const solvedKnown = selected.map((platform) => data.solved.totals[platform]).filter((value): value is number => value != null);
  const solved = solvedKnown.length ? solvedKnown.reduce((total, value) => total + value, 0) : null;
  const week = sumWindow(data.deltas.week, selected);
  const ratingNow = selected.map((platform) => ({ platform, current: data.ratings[platform]?.current ?? null, peak: data.ratings[platform]?.peak ?? null }))
    .filter((row) => row.current !== null);
  const bestRating = ratingNow.sort((a, b) => (b.current ?? 0) - (a.current ?? 0))[0];
  const streak = everySelected ? data.streaks.combined
    : selected.map((platform) => data.streaks.byPlatform[platform]).reduce((best, row) => (row.current > best.current ? row : best), { current: 0, longest: 0 });
  const difficulty = combineDifficulty(data.solved.series, selected);
  const coverage = activityCoverage(activePlatforms);
  const ratingSeries = selected.filter((platform) => data.ratings[platform]?.points.length);
  const contests = selected.flatMap((platform) => data.ratings[platform]?.contests.map((contest) => ({ ...contest, platform })) ?? [])
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 50);
  const unverified = data.platforms.filter((platform) => !platform.verified);
  const { rankings } = data;

  return (
    <div className="grid gap-5" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Time range" className="solar-panel inline-flex gap-1 !rounded-full p-1">
          {ranges.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)}
              className="min-h-9 rounded-full px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-cream/70 hover:text-ink aria-pressed:bg-accent aria-pressed:text-on-accent focus-visible:outline-2 focus-visible:outline-accent">
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Platforms" className="flex flex-wrap gap-2">
          {data.platforms.map(({ platform }) => {
            const Glyph = glyphs[platform];
            const on = selected.includes(platform);
            return (
              <button key={platform} type="button" aria-pressed={on}
                onClick={() => setHidden((current) => (on ? (selected.length > 1 ? [...current, platform] : current) : current.filter((p) => p !== platform)))}
                className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                  on ? "border-white/70 bg-cream-high text-ink shadow-sm" : "border-control-line/30 bg-transparent text-muted line-through hover:bg-cream/50")}>
                {Glyph && <Glyph size={16} />}{platformName(platform)}
              </button>
            );
          })}
        </div>
      </div>

      {unverified.length > 0 && owner && (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning" role="note">
          {unverified.map((p) => platformName(p.platform)).join(", ")} {unverified.length === 1 ? "isn’t" : "aren’t"} verified yet, so {unverified.length === 1 ? "it isn’t" : "they aren’t"} ranked or shown to others.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Zap aria-hidden />} label="Problems solved" value={solved === null ? "—" : number(solved)}
          hint={<Trend value={week.solved} label="This week" />} />
        <Kpi icon={<Trophy aria-hidden />} label="Best rating" value={bestRating ? number(bestRating.current!) : "—"}
          hint={bestRating ? `${platformName(bestRating.platform)}${bestRating.peak && bestRating.peak > bestRating.current! ? ` · peak ${number(bestRating.peak)}` : ""}` : "No rated contests yet"} />
        <Kpi icon={<Flame aria-hidden />} label="Current streak" value={`${streak.current} day${streak.current === 1 ? "" : "s"}`}
          hint={`Longest ${streak.longest} day${streak.longest === 1 ? "" : "s"}`} />
        <Kpi icon={<Target aria-hidden />} label="Standing"
          value={rankings.status === "ranked" && rankings.global?.percentile != null ? `Top ${Math.max(1, 100 - rankings.global.percentile)}%` : rankings.status === "ranked" && rankings.global ? `#${rankings.global.rank}` : "—"}
          hint={rankings.status === "ranked" && rankings.global
            ? `Rank ${number(rankings.global.rank)} of ${number(rankings.global.of)}${rankings.batch ? ` · batch ${rankings.batch.label}: ${number(rankings.batch.rank)} of ${number(rankings.batch.of)}` : ""}`
            : rankings.status === "hidden" ? "Hidden from public leaderboards" : "Verify a handle to be ranked"} />
      </div>

      {owner && <Goals />}
      <Badges userId={userId} owner={owner} />

      <Panel title="Daily activity" description={`Problems solved per day across ${selected.map(platformName).join(", ")}`}>
        {coverage.supported
          ? <Heatmap data={data} platforms={selected} coverage={coverage} />
          : <Unavailable>Daily activity isn’t available for {selected.map(platformName).join(" or ")}, so there’s nothing to chart. This isn’t zero activity.</Unavailable>}
      </Panel>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Rating" description={`Contest ratings over ${rangeLabel[range]}. Dots mark contests.`}
          aside={<ul className="flex flex-wrap gap-3 text-xs font-semibold text-ink">
            {ratingSeries.map((platform) => <li key={platform} className="flex items-center gap-1.5"><span className="h-1 w-4 rounded-full" style={{ background: platformColor(platform) }} />{platformName(platform)}</li>)}
          </ul>}>
          {ratingSeries.length ? (
            <>
              <RatingChart data={data} platforms={ratingSeries} />
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Contest results ({contests.length})</summary>
                {contests.length ? (
                  <div className="mt-2 max-h-56 overflow-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-cream-high text-muted"><tr><th className="py-1 pr-2">Date</th><th className="pr-2">Contest</th><th className="pr-2">Rank</th><th className="text-right">Rating</th></tr></thead>
                      <tbody>{contests.map((contest) => (
                        <tr key={`${contest.platform}${contest.contestId}`} className="border-t border-line/60">
                          <td className="py-1 pr-2 whitespace-nowrap">{contest.date}</td>
                          <td className="pr-2">{contest.name} <span className="text-muted">· {platformName(contest.platform)}</span></td>
                          <td className="pr-2 tabular-nums">{contest.rank ?? "—"}</td>
                          <td className="text-right tabular-nums">{contest.oldRating ?? "?"} → {contest.newRating ?? "?"}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <p className="mt-2 text-xs text-muted">No contests in this period.</p>}
              </details>
            </>
          ) : <Unavailable>No rating history for {rangeLabel[range]}. Ratings appear after a rated contest.</Unavailable>}
        </Panel>

        <Panel title="What changed" description="Compared with the period before">
          <div className="grid gap-3">
            <ChangeRow title="This week" window={data.deltas.week} platforms={selected} allSelected={everySelected} />
            <ChangeRow title="This month" window={data.deltas.month} platforms={selected} allSelected={everySelected} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Difficulty" description={`Problems solved by difficulty over ${rangeLabel[range]}`}
          aside={<ul className="flex gap-3 text-xs font-semibold text-ink">
            {(["easy", "medium", "hard"] as const).map((level) => <li key={level} className="flex items-center gap-1.5 capitalize"><span className="size-2.5 rounded-sm" style={{ background: difficultyColors[level] }} />{level}</li>)}
          </ul>}>
          {difficulty.length ? <DifficultyChart points={difficulty} />
            : <Unavailable>A difficulty split isn’t available for {selected.map(platformName).join(" or ")}. It’s reported for LeetCode only.</Unavailable>}
        </Panel>

        <Panel title="Topics" description="Share of solved problems by topic, balanced across platforms. Totals to date, not limited by the range.">
          {data.topics.available ? (
            <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              {data.topics.radar.length >= 3 ? <TopicRadar topics={data.topics.radar} /> : (
                <ul className="grid gap-1.5 text-sm">{data.topics.radar.map((topic) => <li key={topic.tag} className="flex justify-between"><span>{topic.tag}</span><span className="tabular-nums text-muted">{topic.solved}</span></li>)}</ul>
              )}
              <div className="grid gap-3 text-sm">
                {data.topics.strengths.length > 0 ? (
                  <>
                    <div><h4 className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">Strongest</h4>
                      <ul className="flex flex-wrap gap-1.5">{data.topics.strengths.map((t) => <li key={t.tag} className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">{t.tag} · {t.solved}</li>)}</ul></div>
                    <div><h4 className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">Least practised</h4>
                      <ul className="flex flex-wrap gap-1.5">{data.topics.leastPracticed.map((t) => <li key={t.tag} className="rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning">{t.tag} · {t.solved}</li>)}</ul></div>
                  </>
                ) : <p className="text-xs text-muted">Strengths appear once at least six topics have solves.</p>}
              </div>
            </div>
          ) : <Unavailable>Topic data isn’t available yet. It syncs from LeetCode and Codeforces.</Unavailable>}
        </Panel>
      </div>
      <p className="text-center text-xs text-muted">Updated {new Date(data.generatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · days use {data.timezone}</p>
    </div>
  );
}

export default function ProgressDashboard(props: { userId: number; owner: boolean }) {
  return <LeaderboardQueryProvider><Dashboard {...props} /></LeaderboardQueryProvider>;
}

export type { ProgressData };
