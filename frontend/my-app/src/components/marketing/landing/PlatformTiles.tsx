"use client";

import Image from "next/image";
import { Flame, UsersRound } from "lucide-react";
import { cn } from "@/utils/cn";
import { CountUp } from "./CountUp";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "./icons";


const base = "platform-tile flex min-h-[158px] flex-col justify-start py-6 pr-4 pl-[clamp(2.25rem,18cqw,3.25rem)]";
/** Pre-rendered 3D clay objects (public/art/*.webp, transparent). Decorative; the hover pop is in globals.css (.tile-art). */
const ART = {
  leetcode: { w: 440, h: 343 },
  codeforces: { w: 440, h: 402 },
  codechef: { w: 440, h: 382 },
  streak: { w: 365, h: 440 },
  groups: { w: 440, h: 322 },
} as const;

function Art({ name, className }: { name: keyof typeof ART; className: string }) {
  const { w, h } = ART[name];
  return (
    <Image
      src={`/art/${name}.webp`}
      alt=""
      width={w}
      height={h}
      sizes="140px"
      loading="eager"
      draggable={false}
      className={cn("tile-art pointer-events-none absolute z-10 h-auto select-none drop-shadow-[0_10px_8px_rgb(124_45_8/0.28)]", className)}
    />
  );
}

function Stat({ value, label, suffix, children }: { value?: number; label: string; suffix?: string; children?: React.ReactNode }) {
  return (
    <div className="relative z-10 flex flex-col pt-3.5">
      <span className="font-display text-[clamp(1.625rem,13.5cqw,2.5rem)] leading-none font-extrabold tracking-tight text-ink tabular-nums">
        {value !== undefined ? <CountUp value={value} suffix={suffix} /> : children}
      </span>
      <span className="-mt-0.5 mb-2 max-w-[56cqw] text-[0.8125rem] leading-snug font-medium text-ink/65">{label}</span>
    </div>
  );
}

function Head({ icon, name }: { icon: React.ReactNode; name: string }) {
  return (
    <div className="relative z-10 flex h-8 items-center gap-2 text-[0.9375rem] leading-none font-semibold text-ink/85">
      <span className="grid size-8 shrink-0 place-items-center">{icon}</span>
      {name}
    </div>
  );
}

export function PlatformTiles() {
  return (
    <section aria-labelledby="highlights-title" className="mx-auto w-full max-w-[min(94vw,96rem)] px-4 pt-16 sm:px-6 lg:px-0">
      <h2 id="highlights-title" className="font-display mx-auto mb-10 max-w-3xl text-center text-[2.25rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance text-ink sm:text-[3.5rem]">
        Every number that matters, side by side.
      </h2>
      <ul tabIndex={0} aria-label="Sample stats, swipe sideways on small screens" className="mx-auto grid list-none items-stretch gap-x-6 gap-y-9 rounded-3xl focus-visible:outline-2 focus-visible:outline-accent max-[30rem]:mx-[calc(-3vw-1rem)] max-[30rem]:-mt-6 max-[30rem]:-mb-12 max-[30rem]:flex max-[30rem]:snap-x max-[30rem]:snap-mandatory max-[30rem]:gap-x-4 max-[30rem]:overflow-x-auto max-[30rem]:overflow-y-hidden max-[30rem]:rounded-none max-[30rem]:px-[calc(3vw+2rem)] max-[30rem]:pt-10 max-[30rem]:pb-16 max-[30rem]:[scrollbar-width:none] max-[30rem]:[&>li]:w-[78%] max-[30rem]:[&>li]:shrink-0 max-[30rem]:[&>li]:snap-center min-[30rem]:grid-cols-2 lg:grid-cols-6 lg:gap-x-9 xl:grid-cols-5 [&>li]:lg:col-span-2 [&>li:nth-child(4)]:lg:col-start-2 [&>li]:xl:col-span-1 [&>li:nth-child(4)]:xl:col-start-auto">
        <li className="@container">
          <div className={cn(base, "tile-lc h-full")}>
            <Head icon={<LeetCodeGlyph size={30} />} name="LeetCode" />
            <Stat value={342} label="Medium + Hard" />
            <Art name="leetcode" className="right-[3cqw] bottom-3 w-[38cqw] max-w-[7rem]" />
          </div>
        </li>
        <li className="@container">
          <div className={cn(base, "tile-cf h-full")}>
            <Head icon={<CodeforcesGlyph size={26} />} name="Codeforces" />
            <Stat value={1642} label="Expert Peak" />
            <Art name="codeforces" className="right-[4cqw] bottom-2 w-[40cqw] max-w-[7.5rem]" />
          </div>
        </li>
        <li className="@container">
          <div className={cn(base, "tile-cc h-full")}>
            <Head icon={<CodeChefGlyph size={30} />} name="CodeChef" />
            <Stat label="1,310 Rating"><CountUp value={4} />★</Stat>
            <Art name="codechef" className="right-[3cqw] bottom-2 w-[42cqw] max-w-[8rem]" />
          </div>
        </li>
        <li className="@container">
          <div className={cn(base, "tile-st h-full")}>
            <Head icon={<Flame className="size-6 fill-solar text-solar" aria-hidden />} name="Streak" />
            <Stat value={14} suffix="d" label="Current Streak" />
            <Art name="streak" className="right-[5cqw] bottom-2 w-[33cqw] max-w-[6.25rem]" />
          </div>
        </li>
        <li className="@container min-[30rem]:col-span-2 min-[30rem]:mx-auto min-[30rem]:w-[calc(50%-0.75rem)] lg:mx-0 lg:w-auto">
          <div className={cn(base, "tile-gr h-full")}>
            <Head icon={<UsersRound className="size-6 fill-verified/80 text-verified" aria-hidden />} name="Groups" />
            <Stat label="Compete with friends">Join</Stat>
            <Art name="groups" className="right-0 bottom-1 w-[34cqw] max-w-[6.25rem]" />
          </div>
        </li>
      </ul>
      <p className="mt-10 flex items-center justify-center gap-4 text-xs font-medium text-muted before:h-px before:w-16 before:bg-ink/20 after:h-px after:w-16 after:bg-ink/20">Illustrative sample stats.</p>
    </section>
  );
}
