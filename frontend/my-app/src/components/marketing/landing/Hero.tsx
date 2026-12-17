"use client";

import { Fragment } from "react";
import { LineChart, Trophy, User, Users } from "lucide-react";
import BlurText from "@/components/BlurText";
import { BlurFade } from "@/components/ui/blur-fade";
import { DemoWindow } from "./DemoWindow";
import { PillTabs } from "./pill-tabs";
import { useDemoView, type DemoView } from "./view-context";

const views = [
  { value: "leaderboard", label: "Leaderboard", icon: <Trophy className="size-4" aria-hidden /> },
  { value: "coders", label: "Coders", icon: <User className="size-4" aria-hidden /> },
  { value: "groups", label: "Study Groups", icon: <Users className="size-4" aria-hidden /> },
  { value: "insights", label: "Insights", icon: <LineChart className="size-4" aria-hidden /> },
] satisfies { value: DemoView; label: string; icon: React.ReactNode }[];

export function Hero() {
  const { view, setView } = useDemoView();
  return (
    <Fragment>
      <section className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-6 text-center" aria-label="UpSprint introduction">
        <BlurText as="h1" text="Your coding across three platforms, finally in one race." animateBy="words" delay={80} trigger="load"
          className="font-display w-full max-w-4xl justify-center text-balance text-[2.375rem] leading-[0.98] font-extrabold tracking-[-0.03em] text-ink lg:text-[4.375rem] lg:leading-[0.97]" />
        <BlurFade delay={0.5} duration={0.6} className="flex w-full justify-center">
          <p className="max-w-3xl text-pretty text-[0.9375rem] leading-relaxed font-medium text-muted">
            UpSprint syncs your LeetCode, Codeforces, and CodeChef stats automatically—turning scattered submissions into unified streaks, verified ranks, and private study-group competition.
          </p>
        </BlurFade>
        <BlurFade delay={0.65} duration={0.6} className="flex w-full justify-center">
          <PillTabs tone="dark" label="Preview views" value={view === "settings" ? null : view} items={views}
            onValueChange={(next) => setView(next)} className="mt-1 max-w-full flex-wrap justify-center p-1.5" />
        </BlurFade>
      </section>
      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6" aria-label="Product preview">
        <BlurFade delay={0.8} duration={0.7} offset={12}><DemoWindow /></BlurFade>
      </section>
    </Fragment>
  );
}
