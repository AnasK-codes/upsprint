"use client";

import Link from "next/link";
import { ChevronRight, Flame, Users } from "lucide-react";
import { HoverComet } from "@/components/HoverComet";
import { cn } from "@/utils/cn";
import { CountUp } from "./CountUp";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "./icons";
import { ChefHat, CodeforcesBars, Flame as FlameArt, GroupShapes, LeetCodeObject } from "../illustrations";


const base = "platform-tile relative flex min-h-[148px] flex-col justify-between overflow-hidden rounded-3xl p-5 transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none";
const art = "pointer-events-none absolute size-32";

function Stat({ value, label, suffix, children }: { value?: number; label: string; suffix?: string; children?: React.ReactNode }) {
  return (
    <div className="relative z-10 flex flex-col gap-0.5 pt-4">
      <span className="font-display text-[2.375rem] leading-[1.05] font-extrabold tracking-tight text-ink tabular-nums">
        {value !== undefined ? <CountUp value={value} suffix={suffix} /> : children}
      </span>
      <span className="text-xs font-medium text-muted">{label}</span>
    </div>
  );
}

function Head({ icon, name }: { icon: React.ReactNode; name: string }) {
  return <div className="relative z-10 flex items-center gap-2 text-sm font-semibold text-ink">{icon}{name}</div>;
}

export function PlatformTiles() {
  return (
    <section aria-label="Platform and streak highlights" className="mx-auto w-full max-w-[min(94vw,96rem)] px-4 pt-2 sm:px-6 lg:px-0">
      <ul className="grid list-none items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
        <li className="lg:-skew-x-6 lg:-rotate-3 lg:translate-y-2 lg:hover:skew-x-0 lg:hover:rotate-0 lg:transition-transform lg:duration-200 motion-reduce:transition-none">
          <HoverComet depth={5}><div className={cn(base, "tile-lc h-full")}>
            <Head icon={<LeetCodeGlyph size={20} />} name="LeetCode" />
            <Stat value={342} label="Medium + Hard" />
            <LeetCodeObject className={cn(art, "-right-2 -bottom-2")} />
          </div></HoverComet>
        </li>
        <li className="lg:-skew-x-3 lg:-rotate-1 lg:translate-y-1 lg:hover:skew-x-0 lg:hover:rotate-0 lg:transition-transform lg:duration-200 motion-reduce:transition-none">
          <HoverComet depth={5}><div className={cn(base, "tile-cf h-full")}>
            <Head icon={<CodeforcesGlyph size={20} />} name="Codeforces" />
            <Stat value={1642} label="Expert Peak" />
            <CodeforcesBars className={cn(art, "right-0 -bottom-1")} />
          </div></HoverComet>
        </li>
        <li>
          <HoverComet depth={5}><div className={cn(base, "tile-cc h-full")}>
            <Head icon={<CodeChefGlyph size={20} />} name="CodeChef" />
            <Stat label="1,310 Rating"><CountUp value={4} />★</Stat>
            <ChefHat className={cn(art, "-right-1 -bottom-2")} />
          </div></HoverComet>
        </li>
        <li className="lg:skew-x-3 lg:rotate-1 lg:translate-y-1 lg:hover:skew-x-0 lg:hover:rotate-0 lg:transition-transform lg:duration-200 motion-reduce:transition-none">
          <HoverComet depth={5}><div className={cn(base, "tile-st h-full")}>
            <Head icon={<Flame className="size-5 fill-solar text-solar" aria-hidden />} name="Streak" />
            <Stat value={14} suffix="d" label="Current Streak" />
            <FlameArt className={cn(art, "-right-1 -bottom-2")} />
          </div></HoverComet>
        </li>
        <li className="lg:skew-x-6 lg:rotate-3 lg:translate-y-2 lg:hover:skew-x-0 lg:hover:rotate-0 lg:transition-transform lg:duration-200 motion-reduce:transition-none">
          <HoverComet depth={5}><div className={cn(base, "tile-gr h-full")}>
            <Head icon={<Users className="size-5 fill-verified text-verified" aria-hidden />} name="Groups" />
            <div className="relative z-10 flex items-center justify-between gap-2 pt-4">
              <span className="text-xs font-semibold text-muted">Join &amp; Compete</span>
              <Link href="/leaderboard?tab=groups" aria-label="Explore study groups"
                className="flex size-8 items-center justify-center rounded-full border border-ink/10 bg-cream-high text-ink shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
            <GroupShapes className={cn(art, "right-0 -bottom-3")} />
          </div></HoverComet>
        </li>
      </ul>
      <p className="mt-4 text-center text-xs font-medium text-muted">Illustrative sample stats.</p>
    </section>
  );
}
