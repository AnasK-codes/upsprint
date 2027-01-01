"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Download, ExternalLink } from "lucide-react";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";
import { Button } from "@/components/ui/button";
import { ContestsSkeleton } from "@/components/skeletons";
import { useAuth } from "@/hooks/useAuth";
import { API_BASE, api, type ContestItem } from "@/services/api";
import { cn } from "@/utils/cn";
import { platformName, platforms } from "@/utils/platforms";

const glyphs: Record<string, typeof LeetCodeGlyph> = { leetcode: LeetCodeGlyph, codeforces: CodeforcesGlyph, codechef: CodeChefGlyph };
const calendarStamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export const googleCalendarUrl = (c: ContestItem) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: c.name, dates: `${calendarStamp(c.startsAt)}/${calendarStamp(c.endsAt)}`, details: `${platformName(c.platform)} contest\n${c.url}`, location: c.url,
  })}`;

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600), minutes = Math.round((seconds % 3600) / 60);
  return [hours ? `${hours} h` : "", minutes ? `${minutes} min` : ""].filter(Boolean).join(" ");
}

function Calendar() {
  const { user } = useAuth();
  const timeZone = user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [selected, setSelected] = useState<string[]>([]);
  const query = useQuery({ queryKey: ["contests", selected.join(",")], queryFn: ({ signal }) => api.getContests(selected, signal), staleTime: 60_000 });

  const groups = useMemo(() => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    const label = new Intl.DateTimeFormat(undefined, { timeZone, weekday: "long", month: "long", day: "numeric" });
    const map = new Map<string, { label: string; items: ContestItem[] }>();
    for (const contest of query.data?.contests ?? []) {
      const key = day.format(new Date(contest.startsAt));
      map.set(key, { label: label.format(new Date(contest.startsAt)), items: [...(map.get(key)?.items ?? []), contest] });
    }
    return [...map.values()];
  }, [query.data, timeZone]);
  const time = new Intl.DateTimeFormat(undefined, { timeZone, hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
  const feed = `${API_BASE}/contests/calendar.ics${selected.length ? `?platform=${selected.join(",")}` : ""}`;

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-4xl gap-5">
        <header>
          <h1 className="text-4xl font-bold text-ink sm:text-5xl">Contest calendar</h1>
          <p className="mt-1 text-muted">Upcoming contests on LeetCode, Codeforces and CodeChef. Times are shown in {timeZone.replaceAll("_", " ")}.</p>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Platforms" className="flex flex-wrap gap-2">
            {platforms.map((platform) => {
              const on = selected.includes(platform);
              const Glyph = glyphs[platform];
              return (
                <button key={platform} type="button" aria-pressed={on} onClick={() => setSelected(on ? selected.filter((p) => p !== platform) : [...selected, platform])}
                  className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-accent", on ? "border-accent bg-accent text-on-accent" : "border-control-line/70 bg-cream-high/70 text-ink")}>
                  {Glyph && <Glyph className="size-4" aria-hidden />}{platformName(platform)}
                </button>
              );
            })}
          </div>
          <Button asChild variant="outline" size="sm"><a href={feed}><Download aria-hidden /> Calendar feed (.ics)</a></Button>
        </div>

        {query.isPending ? <ContestsSkeleton />
          : query.isError ? <p role="alert" className="solar-panel p-5 text-sm text-danger">Couldn’t load contests. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>
          : groups.length === 0 ? <p className="solar-panel p-5 text-sm text-muted">No upcoming contests listed yet. The list refreshes every few hours.</p>
          : groups.map((group) => (
            <section key={group.label} aria-label={group.label} className="grid gap-2">
              <h2 className="text-lg font-bold text-ink">{group.label}</h2>
              <ul className="grid gap-2.5">
                {group.items.map((contest) => {
                  const Glyph = glyphs[contest.platform];
                  return (
                    <li key={contest.id} className="solar-panel flex flex-wrap items-center gap-3 p-4">
                      {Glyph && <Glyph className="size-7 shrink-0" aria-label={platformName(contest.platform)} />}
                      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <p className="font-semibold text-ink">{contest.name}</p>
                        <p className="text-sm text-muted">{time.format(new Date(contest.startsAt))} · {duration(contest.durationSeconds)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm"><a href={googleCalendarUrl(contest)} target="_blank" rel="noreferrer"><CalendarPlus aria-hidden /> Google Calendar</a></Button>
                        <Button asChild variant="outline" size="sm"><a href={`${API_BASE}/contests/${contest.id}/calendar.ics`}><Download aria-hidden /> .ics</a></Button>
                        <Button asChild variant="ghost" size="sm"><a href={contest.url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Open<span className="sr-only"> {contest.name}</span></a></Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        {user && <p className="text-sm text-muted">Want reminders? Choose platforms and lead times in <Link className="underline" href="/notifications">notification settings</Link>.</p>}
      </div>
    </div>
  );
}

export default function ContestsPage() {
  return <LeaderboardQueryProvider><Calendar /></LeaderboardQueryProvider>;
}
