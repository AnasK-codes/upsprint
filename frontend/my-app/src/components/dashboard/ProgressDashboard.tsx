"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, CalendarCheck, CircleCheckBig, Crown, GitCompareArrows, Grid3x3, Layers, Medal, Minus, Shapes, Target, TrendingUp } from "lucide-react";
import { api, ApiError, type ProgressData, type ProgressRange, type ProgressWindow } from "@/services/api";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { AtCoderGlyph, CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";
import { BadgeGroup } from "@/components/ui/badge-group";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";
import { platformName } from "@/utils/platforms";
import Badges from "./Badges";
import Goals from "./Goals";
import { Heatmap } from "./charts";
import { BentoCard, BentoGrid, useReveal } from "./bento";
import { RatingCard } from "./RatingCard";
import { Ring, StreakCard } from "./Streak";
import { CountUp } from "@/components/marketing/landing/CountUp";
import { activityCoverage, combineDifficulty, daysBetween, percentChange, sumWindow } from "./derive";

// recharts is large. Loading it on demand keeps it out of the chunks other pages prefetch for links to the dashboard.
const DifficultyChart = dynamic(() => import("./RechartsPanels").then((m) => m.DifficultyChart), { ssr: false, loading: () => <Skeleton className="h-[330px] rounded-2xl" /> });
const TopicRadar = dynamic(() => import("./RechartsPanels").then((m) => m.TopicRadar), { ssr: false, loading: () => <Skeleton className="h-[270px] rounded-2xl" /> });

const glyphs: Record<string, typeof LeetCodeGlyph> = { leetcode: LeetCodeGlyph, codeforces: CodeforcesGlyph, codechef: CodeChefGlyph, atcoder: AtCoderGlyph };
const ranges: Array<{ id: ProgressRange; label: string }> = [
  { id: "30d", label: "30 days" }, { id: "90d", label: "90 days" }, { id: "1y", label: "1 year" }, { id: "all", label: "All time" },
];
const rangeLabel: Record<ProgressRange, string> = { "30d": "the last 30 days", "90d": "the last 90 days", "1y": "the last year", all: "all time" };
const number = (value: number) => value.toLocaleString();

function Unavailable({ children }: { children: ReactNode }) {
  return <p className="solar-inset flex min-h-28 items-center justify-center px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

function Trend({ value, unit = "", invert = false, label }: { value: number | null; unit?: string; invert?: boolean; label: string }) {
  if (value === null) return <span className="text-muted">{label}: no data yet</span>;
  const good = invert ? value < 0 : value > 0;
  const Icon = value === 0 ? Minus : value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold", value === 0 ? "bg-ink/5 text-muted" : good ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{value > 0 ? "up" : value < 0 ? "down" : "unchanged"}</span>
      {value > 0 ? "+" : ""}{number(value)}{unit}
    </span>
  );
}

function Kpi({ icon, label, value, hint, extra, className, delay }: { icon: ReactNode; label: string; value: ReactNode; hint: ReactNode; extra?: ReactNode; className?: string; delay?: number }) {
  const reveal = useReveal(delay);
  return (
    <motion.div {...reveal} className={cn("solar-panel relative flex min-w-0 items-center justify-between gap-3 overflow-hidden p-4 sm:p-5", className)}>
      <div className="relative flex min-w-0 flex-col gap-2">
        <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-muted uppercase">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl border border-[#e2561b]/20 bg-[#f97316]/10 text-[#c2410c] [&_svg]:size-[18px] [&_svg]:[stroke-width:1.8]">{icon}</span>{label}
        </p>
        <p className="font-display text-3xl leading-tight font-extrabold tabular-nums text-ink [overflow-wrap:anywhere] lg:text-4xl">{value}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      {extra}
    </motion.div>
  );
}

function ChangeRow({ title, window, platforms, allSelected }: {
  title: string; window: ProgressWindow | null; platforms: string[]; allSelected: boolean;
}) {
  const sum = sumWindow(window, platforms);
  const activityChange = percentChange(sum.activity.current, sum.activity.previous);
  const ratingRows = platforms.filter((platform) => window?.byPlatform[platform] && sum.ratings[platform] !== null);
  return (
    <div className="solar-inset p-4">
      <h4 className="mb-3 text-sm font-bold text-ink">{title}</h4>
      {!window ? <p className="text-xs text-muted">No comparison yet.</p> : (
        <dl className="grid gap-2.5 text-sm">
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
    <div role="status" aria-label="Loading progress">
      <BentoGrid>
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-panel md:col-span-2" />)}
        <Skeleton className="h-[28rem] rounded-panel md:col-span-6" />
        <Skeleton className="h-64 rounded-panel md:col-span-4" /><Skeleton className="h-64 rounded-panel md:col-span-2" />
      </BentoGrid>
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
  const platformNames = selected.map(platformName).join(", ");
  const weekStart = new Date(Date.parse(data.today) - 6 * 86_400_000).toISOString().slice(0, 10);
  const lastWeek = daysBetween(weekStart, data.today).map((day) => {
    const known = coverage.supported && (coverage.from === null || day >= coverage.from);
    const row = data.heatmap.days.find((entry) => entry.date === day);
    return { date: day, count: known ? selected.reduce((sum, platform) => sum + (row?.byPlatform[platform] ?? 0), 0) : null };
  });
  const activeThisWeek = lastWeek.filter((day) => (day.count ?? 0) > 0).length;
  const percentile = rankings.status === "ranked" ? rankings.global?.percentile ?? null : null;

  return (
    <div className="premium-surface grid grid-cols-[minmax(0,1fr)] gap-5 sm:gap-6" aria-busy={query.isFetching}>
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

      <BentoGrid>
        <Kpi className="md:col-span-2" icon={<CircleCheckBig aria-hidden />} label="Problems solved"
          value={solved === null ? "—" : <CountUp value={solved} />} hint={<Trend value={week.solved} label="This week" />} />
        <Kpi delay={0.1} className="md:col-span-2" icon={<Medal aria-hidden />} label="Best rating" value={bestRating ? <CountUp value={bestRating.current!} /> : "—"}
          hint={bestRating ? `${platformName(bestRating.platform)}${bestRating.peak && bestRating.peak > bestRating.current! ? ` · peak ${number(bestRating.peak)}` : ""}` : "No rated contests yet"} />
        <Kpi delay={0.2} className="md:col-span-2" icon={<Crown aria-hidden />} label="Standing"
          value={percentile != null ? <>Top <CountUp value={Math.max(1, 100 - percentile)} suffix="%" /></> : rankings.status === "ranked" && rankings.global ? `#${rankings.global.rank}` : "—"}
          hint={rankings.status === "ranked" && rankings.global
            ? `Rank ${number(rankings.global.rank)} of ${number(rankings.global.of)}${rankings.batch ? ` · batch ${rankings.batch.label}: ${number(rankings.batch.rank)} of ${number(rankings.batch.of)}` : ""}`
            : rankings.status === "hidden" ? "Hidden from public leaderboards" : "Verify a handle to be ranked"}
          extra={percentile != null && <div className="max-[380px]:hidden md:max-lg:hidden"><Ring value={percentile} max={100} size={76} stroke={9} label={`Percentile ${percentile}`}><CountUp value={percentile} className="text-sm font-bold tabular-nums text-ink" /></Ring></div>} />

        {ratingSeries.length ? (
          <RatingCard className="md:col-span-6" data={data} platforms={ratingSeries} description={`Contest ratings over ${rangeLabel[range]}.`}>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Contest results ({contests.length})</summary>
                {contests.length ? (
                  <ul className="mt-2 max-h-72 overflow-y-auto text-xs" tabIndex={0} aria-label="Contest results, newest first">
                    {contests.map((contest) => (
                      <li key={`${contest.platform}${contest.contestId}`} className="grid gap-x-6 gap-y-2 border-t border-line/60 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink [overflow-wrap:anywhere]">{contest.name}</p>
                          <p className="mt-0.5 text-muted">{contest.date} · {platformName(contest.platform)}</p>
                        </div>
                        <dl className="flex flex-wrap gap-x-6 gap-y-1 tabular-nums sm:justify-end sm:text-right">
                          <div className="sm:min-w-24"><dt className="text-muted">Rank</dt><dd className="font-semibold whitespace-nowrap text-ink">{contest.rank === null ? "—" : number(contest.rank)}</dd></div>
                          <div className="sm:min-w-44"><dt className="text-muted">Rating</dt><dd className="font-semibold text-ink">{contest.oldRating === null ? "?" : number(contest.oldRating)} → {contest.newRating === null ? "?" : number(contest.newRating)}</dd></div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-xs text-muted">No contests in this period.</p>}
              </details>
          </RatingCard>
        ) : (
          <BentoCard className="md:col-span-6" name="Rating" Icon={TrendingUp} description={`Contest ratings over ${rangeLabel[range]}.`}>
            <Unavailable>No rating history for {rangeLabel[range]}. Ratings appear after a rated contest.</Unavailable>
          </BentoCard>
        )}

        <StreakCard className="md:col-span-4" current={streak.current} longest={streak.longest} week={lastWeek} />
        <BentoCard className="md:col-span-2" name="This week" Icon={CalendarCheck} description="Days with a solve, last 7">
          <div className="grid h-full place-content-center justify-items-center gap-3">
            {coverage.supported ? (
              <>
                <Ring value={activeThisWeek} max={7} size={148} label={`${activeThisWeek} of 7 days active`}>
                  <span className="font-display text-3xl font-extrabold tabular-nums text-ink">{activeThisWeek}<span className="text-lg text-muted">/7</span></span>
                </Ring>
                <p className="text-center text-sm font-semibold text-ink">{activeThisWeek === 7 ? "Perfect week" : activeThisWeek ? `${7 - activeThisWeek} day${activeThisWeek === 6 ? "" : "s"} to a full week` : "Solve one to start"}</p>
              </>
            ) : <Unavailable>Daily activity isn’t available for these platforms.</Unavailable>}
          </div>
        </BentoCard>

        <BentoCard className="md:col-span-6 lg:col-span-4" name="Daily activity" Icon={Grid3x3} description={`Problems solved per day across ${platformNames}`}>
          {coverage.supported
            ? <div className="grid h-full content-center"><Heatmap data={data} platforms={selected} coverage={coverage} /></div>
            : <Unavailable>Daily activity isn’t available for {selected.map(platformName).join(" or ")}, so there’s nothing to chart. This isn’t zero activity.</Unavailable>}
        </BentoCard>
        <BentoCard className="md:col-span-6 lg:col-span-2" name="Difficulty" Icon={Layers} description={`Solved by difficulty over ${rangeLabel[range]}`}>
          {difficulty.length ? <DifficultyChart points={difficulty} />
            : <Unavailable>A difficulty split isn’t available for {selected.map(platformName).join(" or ")}. It’s reported for LeetCode only.</Unavailable>}
        </BentoCard>

        {owner && <div className="min-w-0 md:col-span-6 [&>*]:h-full"><Goals /></div>}

        <BentoCard className="md:col-span-6 lg:col-span-3" name="What changed" Icon={GitCompareArrows} description="Compared with the period before">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <ChangeRow title="This week" window={data.deltas.week} platforms={selected} allSelected={everySelected} />
            <ChangeRow title="This month" window={data.deltas.month} platforms={selected} allSelected={everySelected} />
          </div>
        </BentoCard>
        <BentoCard className="md:col-span-6 lg:col-span-3" centered name="Topics" Icon={Shapes} description="Share of solved problems by topic, to date">
          {data.topics.available ? (
            <div className="grid gap-4">
              {data.topics.radar.length >= 3 ? <TopicRadar topics={data.topics.radar} /> : (
                <ul className="grid gap-1.5 text-sm">{data.topics.radar.map((topic) => <li key={topic.tag} className="flex justify-between gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{topic.tag}</span><span className="tabular-nums text-muted">{topic.solved}</span></li>)}</ul>
              )}
              <div className="grid min-w-0 gap-3 text-sm">
                {data.topics.strengths.length > 0 ? (
                  <>
                    <div><h4 className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">Strongest</h4>
                      <ul className="flex flex-wrap gap-1.5">{data.topics.strengths.map((t) => <li key={t.tag} className="min-w-0 max-w-full"><BadgeGroup tone="success" badge={number(t.solved)}>{t.tag}</BadgeGroup></li>)}</ul></div>
                    <div><h4 className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">Least practised</h4>
                      <ul className="flex flex-wrap gap-1.5">{data.topics.leastPracticed.map((t) => <li key={t.tag} className="min-w-0 max-w-full"><BadgeGroup tone="warning" badge={number(t.solved)}>{t.tag}</BadgeGroup></li>)}</ul></div>
                  </>
                ) : <p className="text-xs text-muted">Strengths appear once at least six topics have solves.</p>}
              </div>
              {data.topics.radar[0] && (
                <div className="grid justify-items-center gap-1 border-t border-ink/10 pt-3 text-center text-sm">
                  <p className="flex flex-wrap items-center justify-center gap-2 font-semibold text-ink [overflow-wrap:anywhere]">Most practised: {data.topics.radar[0].tag}<TrendingUp className="size-4 text-[#e2561b]" aria-hidden /></p>
                  <p className="text-xs text-muted">{number(data.topics.radar[0].solved)} solved · totals to date</p>
                </div>
              )}
            </div>
          ) : <Unavailable>Topic data isn’t available yet. It syncs from LeetCode and Codeforces.</Unavailable>}
        </BentoCard>

        <div className="min-w-0 empty:hidden md:col-span-6"><Badges userId={userId} owner={owner} /></div>
      </BentoGrid>
      <p className="text-center text-xs text-muted">Updated {new Date(data.generatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · days use {data.timezone}</p>
    </div>
  );
}

export default function ProgressDashboard(props: { userId: number; owner: boolean }) {
  return <LeaderboardQueryProvider><Dashboard {...props} /></LeaderboardQueryProvider>;
}

export type { ProgressData };
