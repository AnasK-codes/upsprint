"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useInView, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, BadgeCheck, Check } from "lucide-react";
import { CoderAvatar } from "@/components/CoderAvatar";
import { useMedia } from "@/hooks/useMedia";
import { cn } from "@/utils/cn";
import { CopyCodeButton } from "./CopyCodeButton";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "./icons";
import { sampleCoders, total } from "./sample-data";

const panel = "w-full rounded-3xl border border-white bg-white/80 shadow-[0_30px_45px_-28px_rgb(124_45_8/0.6)]";
const code = "UPSPRINT-8F2K";

/** Children slide in one after another the first time the visual scrolls into view. */
function Reveal({ children, order, from = "x" }: { children: ReactNode; order: number; from?: "x" | "stamp" }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-60px" });
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const hidden = from === "stamp" ? { opacity: 0, scale: 2.2, rotate: -30 } : { opacity: 0, x: 40 };
  const shown = from === "stamp" ? { opacity: 1, scale: 1, rotate: -8 } : { opacity: 1, x: 0 };
  return (
    <motion.div ref={ref} initial={hidden} animate={still || seen ? shown : hidden}
      transition={{ type: "spring", stiffness: 190, damping: 20, delay: still ? 0 : 0.15 + order * 0.18 }}>
      {children}
    </motion.div>
  );
}

const handles = [
  { name: "LeetCode", handle: "anas_k", score: "1.8k", Glyph: LeetCodeGlyph },
  { name: "Codeforces", handle: "anas_k", score: "1.4k", Glyph: CodeforcesGlyph },
  { name: "CodeChef", handle: "anas_k", score: "1.1k", Glyph: CodeChefGlyph },
];

const steps: { title: string; text: string; tone: string; visual: ReactNode }[] = [
  {
    title: "Link your handles.",
    text: "Add them once. UpSprint brings your stats into one leaderboard and keeps track of your daily streak.",
    tone: "bg-[#fdf0d8]",
    visual: (
      <div className="grid w-full gap-3">
        {handles.map(({ name, handle, score, Glyph }, order) => (
          <Reveal key={name} order={order}>
            <div className={cn(panel, "flex items-center gap-4 px-5 py-3.5")}>
              <Glyph size={30} />
              <span className="grid"><span className="text-sm font-bold text-ink">{name}</span><span className="font-mono text-xs text-muted">{handle}</span></span>
              <span className="ml-auto text-lg font-extrabold text-ink tabular-nums">{score}</span>
              <span className="flex size-6 items-center justify-center rounded-full bg-success text-white"><Check className="size-3.5" strokeWidth={3.5} aria-hidden /></span>
            </div>
          </Reveal>
        ))}
        <Reveal order={3}>
          <div className="flex items-center justify-between rounded-3xl bg-ink px-5 py-4 text-cream-high">
            <span className="text-sm font-semibold">Sample total</span><span className="text-2xl font-extrabold tabular-nums">4.3k</span>
          </div>
        </Reveal>
      </div>
    ),
  },
  {
    title: "Prove they’re yours.",
    text: "Paste a temporary code into your coding profile. We confirm ownership and lock out impersonators.",
    tone: "bg-[#e6eec3]",
    visual: (
      <div className="relative w-full">
        <div className={cn(panel, "grid gap-4 p-6")}>
          <div className="flex items-center gap-3">
            <CoderAvatar name="Anas Khan" size={48} className="size-12 [&>span]:bg-solar/30 [&>span]:font-bold [&>span]:text-ink" />
            <span className="grid"><span className="text-base font-bold text-ink">anas_k</span><span className="text-xs text-muted">Your coding profile · example</span></span>
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-muted">Bio</span>
            <span className="rounded-xl border-2 border-dashed border-success/60 bg-success/10 px-3 py-3 text-center font-mono text-xl font-bold tracking-wide text-ink sm:text-2xl">{code}</span>
          </div>
          <Link href="/profile" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-cream-high transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            Verify your handle <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="absolute -top-5 -right-2 sm:-right-5">
          <Reveal order={2} from="stamp">
            <span className="flex items-center gap-1.5 rounded-full bg-success px-4 py-2 text-sm font-extrabold text-white shadow-xl"><BadgeCheck className="size-5" aria-hidden />Verified</span>
          </Reveal>
        </div>
      </div>
    ),
  },
  {
    title: "Invite your circle.",
    text: "Make a private leaderboard for your college batch, ICPC team or placement prep squad. Share one code.",
    tone: "bg-[#fbdcbb]",
    visual: (
      <div className="grid w-full justify-items-center">
        <Image src="/art/people.webp" alt="" width={360} height={299} sizes="170px" draggable={false} className="pointer-events-none relative z-10 -mb-5 h-auto w-32 select-none drop-shadow-[0_18px_14px_rgb(124_45_8/0.3)] sm:w-40" />
        <div className={cn(panel, "grid gap-2 p-4 pt-7")}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1">
            <div><p className="text-sm font-bold text-ink">Placement Prep ’26</p><p className="text-xs text-muted">Sample group · Invite code</p></div>
            <CopyCodeButton code="PP26-XY" />
          </div>
          {sampleCoders.slice(0, 3).map((coder, order) => (
            <Reveal key={coder.rank} order={order}>
              <div className={cn("flex items-center gap-3 rounded-2xl px-3 py-1.5", order === 0 ? "bg-[#fbe3b4]" : "bg-ink/[0.05]")}>
                <span className="w-3 text-xs font-bold text-ink">{coder.rank}</span>
                <CoderAvatar name={coder.name} size={28} className="size-7 [&>span]:bg-solar/30 [&>span]:text-[0.625rem] [&>span]:font-bold [&>span]:text-ink" />
                <span className="text-sm font-semibold text-ink">{coder.name}</span>
                <span className="ml-auto text-sm font-extrabold text-ink tabular-nums">{total(coder).toFixed(1)}k</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    ),
  },
];

/** Each card sticks, then shrinks back as the next one slides over it. */
function Card({ index, progress, stacks }: { index: number; progress: MotionValue<number>; stacks: boolean }) {
  const { title, text, tone, visual } = steps[index];
  const behind = steps.length - 1 - index;
  const scale = useTransform(progress, [index / steps.length, 1], [1, 1 - behind * 0.05], { clamp: true });
  return (
    <li className={cn("mb-6 last:mb-0 sm:mb-10", stacks && "sticky")} style={stacks ? { top: `${5 + index * 1.25}rem` } : undefined}>
      <motion.article style={{ scale: stacks ? scale : 1 }}
        className={cn("grid min-h-[30rem] origin-top items-center gap-8 overflow-hidden rounded-[2rem] border border-white/80 p-6 shadow-[0_-8px_40px_-18px_rgb(124_45_8/0.35),0_30px_50px_-30px_rgb(124_45_8/0.55)] sm:rounded-[2.75rem] sm:p-12 md:grid-cols-2 md:gap-12", tone)}>
        <div className="grid content-center gap-5">
          <span className="w-fit rounded-full bg-ink px-4 py-1.5 text-xs font-bold text-cream-high">Step {index + 1} of {steps.length}</span>
          <h3 className="font-sans text-[2.25rem] leading-[1] font-extrabold tracking-[-0.035em] text-balance text-ink sm:text-[3.5rem]">{title}</h3>
          <p className="max-w-sm text-base font-medium text-ink/75 sm:text-lg">{text}</p>
        </div>
        {visual}
      </motion.article>
    </li>
  );
}

export function HowItWorks() {
  const list = useRef<HTMLOListElement>(null);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const fits = useMedia("(min-width: 768px) and (min-height: 680px)");
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 80px", "end end"] });
  const progress = useTransform(() => scrollYProgress.get());
  return (
    <section aria-labelledby="how-title" className="mx-auto w-full max-w-6xl px-3 py-16 sm:px-6">
      <h2 id="how-title" className="font-display mx-auto mb-10 max-w-3xl text-center text-[2.25rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance text-ink sm:text-[3.5rem]">
        Three rating systems. One fair race.
      </h2>
      <ol ref={list} className="list-none">
        {steps.map((step, index) => <Card key={step.title} index={index} progress={progress} stacks={fits && !still} />)}
      </ol>
    </section>
  );
}
