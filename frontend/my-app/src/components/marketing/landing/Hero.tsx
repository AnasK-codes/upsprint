"use client";

import { Fragment } from "react";
import { LineChart, Trophy, User, Users } from "lucide-react";
import BlurText from "@/components/BlurText";
import { BlurFade } from "@/components/ui/blur-fade";
import type { LeaderboardEntry } from "@/services/api";
import { DemoWindow } from "./DemoWindow";
import { PillTabs } from "./pill-tabs";
import { ScrollTilt } from "./ScrollTilt";
import { useDemoView, type DemoView } from "./view-context";

const views = [
  { value: "leaderboard", label: "Leaderboard", icon: <Trophy className="size-4" aria-hidden /> },
  { value: "coders", label: "Coders", icon: <User className="size-4" aria-hidden /> },
  { value: "groups", label: "Study Groups", icon: <Users className="size-4" aria-hidden /> },
  { value: "insights", label: "Insights", icon: <LineChart className="size-4" aria-hidden /> },
] satisfies { value: DemoView; label: string; icon: React.ReactNode }[];

export function Hero({ live }: { live?: LeaderboardEntry[] }) {
  const { view, setView } = useDemoView();
  return (
    <Fragment>
      <section className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-6 text-center" aria-label="UpSprint introduction">
        <BlurText as="h1" text="Your coding across three platforms, finally in one race." animateBy="words" delay={80} trigger="load"
          className="font-display w-full max-w-[62rem] justify-center text-balance text-[2.375rem] leading-[0.98] font-extrabold tracking-[-0.03em] text-ink lg:text-[clamp(3.5rem,4.5vw,5.25rem)] lg:leading-[0.97]" />
        <BlurFade delay={0.5} duration={0.6} className="flex w-full justify-center">
          <p className="max-w-[64rem] text-pretty text-[0.9375rem] leading-relaxed font-medium text-muted lg:text-[clamp(1rem,1.1vw,1.25rem)] lg:leading-snug">
            UpSprint syncs your LeetCode, Codeforces, and CodeChef stats automatically—<br className="hidden lg:block" />turning scattered submissions into unified streaks, verified ranks, and private study-group competition.
          </p>
        </BlurFade>
        <BlurFade delay={0.65} duration={0.6} className="flex w-full justify-center">
          <PillTabs tone="dark" label="Preview views" value={view === "settings" ? null : view} items={views}
            onValueChange={(next) => setView(next)} className="mt-0.5 grid w-full max-w-sm grid-cols-2 gap-1 rounded-3xl p-1.5 sm:inline-flex sm:w-auto sm:max-w-full sm:flex-wrap sm:justify-center sm:rounded-full" />
        </BlurFade>
      </section>
      <section className="mx-auto w-full px-4 sm:px-6 lg:w-[min(92vw,max(63vw,58rem),86rem)]" aria-label="Product preview">
        <BlurFade delay={0.8} duration={0.7} offset={12}><ScrollTilt><DemoWindow live={live} /></ScrollTilt></BlurFade>
      </section>
    </Fragment>
  );
}
