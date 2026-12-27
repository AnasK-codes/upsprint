"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowLeft, ArrowRight, Crown, RotateCw, Search } from "lucide-react";
import { CoderAvatar } from "@/components/CoderAvatar";
import { useMedia } from "@/hooks/useMedia";
import { cn } from "@/utils/cn";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "./icons";
import { sampleCoders, total } from "./sample-data";

// Made-up handles for the sample coders.
const handles = ["ayushdev", "rohan_21", "arnav_rf", "anas_k"];
const sites = [
  { key: "leetcode", base: "leetcode.com/u/", short: "leetcode/", Glyph: LeetCodeGlyph },
  { key: "codeforces", base: "codeforces.com/profile/", short: "codeforces/", Glyph: CodeforcesGlyph },
  { key: "codechef", base: "codechef.com/users/", short: "codechef/", Glyph: CodeChefGlyph },
] as const;

const chapters = [
  { title: "It starts with one profile.", text: "You type a friend’s username into the URL. Just to check." },
  { title: "Then it’s twelve tabs.", text: "Four friends, three sites. It’s awkward, and it’s a little gross." },
  { title: "Stop stalking. Start competing.", text: "Join once with an invite code. Everyone’s on one board." },
];

/** The stage is drawn at a fixed size and scaled to fit, one layout for wide screens and one for phones. */
type Layout = {
  w: number; h: number; chipW: number; chipH: number; cellW: number; cellH: number;
  cellX: number[]; rowY: number[]; scatter: [number, number, number][];
};
const wide: Layout = {
  w: 960, h: 460, chipW: 256, chipH: 40, cellW: 108, cellH: 52,
  cellX: [392, 510, 628], rowY: [84, 168, 252, 336],
  scatter: [[18, 30, -9], [262, 4, 4], [498, 44, -3], [704, 8, 8], [66, 138, 6], [352, 122, -7], [640, 150, 5], [4, 262, -4], [250, 236, 9], [486, 268, -8], [710, 286, -5], [150, 372, 3]],
};
const narrow: Layout = {
  w: 360, h: 478, chipW: 186, chipH: 34, cellW: 60, cellH: 48,
  cellX: [156, 222, 288], rowY: [82, 162, 242, 322],
  scatter: [[2, 8, -8], [170, 36, 6], [14, 74, 4], [164, 108, -7], [0, 146, -3], [160, 180, 8], [20, 218, 7], [172, 250, -5], [4, 290, -7], [152, 326, 4], [30, 362, 5], [140, 398, -6]],
};

const clamp = { clamp: true };

function Chip({ index, progress, layout }: { index: number; progress: MotionValue<number>; layout: Layout }) {
  const row = Math.floor(index / 3);
  const column = index % 3;
  const { base, short, Glyph, key } = sites[column];
  const [sx, sy, sr] = layout.scatter[index];
  const delay = index * 0.004;
  const origin = [(layout.w - layout.chipW) / 2, layout.h * 0.36];
  const range = [0.16 + delay, 0.3 + delay, 0.5 + delay, 0.66 + delay];
  const x = useTransform(progress, range, [origin[0], sx, sx, layout.cellX[column]], clamp);
  const y = useTransform(progress, range, [origin[1], sy, sy, layout.rowY[row] + 8], clamp);
  const rotate = useTransform(progress, range, [0, sr, -sr / 2, 0], clamp);
  const width = useTransform(progress, [range[2], range[3]], [layout.chipW, layout.cellW], clamp);
  const height = useTransform(progress, [range[2], range[3]], [layout.chipH, layout.cellH], clamp);
  const opacity = useTransform(progress, [range[0], range[0] + 0.05], [0, 1], clamp);
  const urlOpacity = useTransform(progress, [range[2] + 0.05, range[2] + 0.11], [1, 0], clamp);
  const scoreOpacity = useTransform(progress, [range[2] + 0.08, range[2] + 0.14], [0, 1], clamp);
  return (
    <motion.div style={{ x, y, rotate, width, height, opacity }}
      className="absolute top-0 left-0 overflow-hidden [contain:layout_style] will-change-transform rounded-xl border border-white/90 bg-cream-high/95 shadow-[0_12px_22px_-10px_rgb(124_45_8/0.45)]">
      <motion.span style={{ opacity: urlOpacity }} className="absolute inset-0 flex items-center gap-2 px-2.5 font-mono text-[0.625rem] font-semibold text-ink sm:text-[0.6875rem]">
        <Glyph size={14} className="shrink-0" /><span className="truncate">{layout === narrow ? short : base}{handles[row]}</span>
      </motion.span>
      <motion.span style={{ opacity: scoreOpacity }} className="absolute inset-0 flex items-center justify-center gap-1.5 text-sm font-bold text-ink tabular-nums">
        <Glyph size={14} className="shrink-0" />{sampleCoders[row][key].toFixed(1)}k
      </motion.span>
    </motion.div>
  );
}

function BoardRow({ row, progress, layout }: { row: number; progress: MotionValue<number>; layout: Layout }) {
  const coder = sampleCoders[row];
  const isWide = layout === wide;
  const start = 0.6 + row * 0.025;
  const opacity = useTransform(progress, [start, start + 0.08], [0, 1], clamp);
  const x = useTransform(progress, [start, start + 0.1], [-24, 0], clamp);
  const totalOpacity = useTransform(progress, [start + 0.1, start + 0.16], [0, 1], clamp);
  const crownScale = useTransform(progress, [0.8, 0.85, 0.88], [0, 1.35, 1], clamp);
  return (
    <>
      <motion.div style={{ opacity, x, top: layout.rowY[row], height: layout.cellH + 16, left: isWide ? 90 : 2, width: isWide ? 780 : 356 }}
        className={cn("absolute rounded-2xl border border-white/80 shadow-sm", row === 0 ? "bg-[#fbe3b4]" : "bg-cream-high/70")} />
      <motion.div style={{ opacity, x, top: layout.rowY[row] + 8, height: layout.cellH, left: isWide ? 108 : 10 }} className="absolute flex items-center gap-2.5">
        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", row === 0 ? "bg-[#f9a825] text-white" : "bg-ink/10 text-ink")}>{row + 1}</span>
        {isWide && <CoderAvatar name={coder.name.replace(" (You)", "")} size={32} className="size-8 shrink-0 [&>span]:bg-solar/30 [&>span]:text-xs [&>span]:font-bold [&>span]:text-ink" />}
        <span className={cn("grid leading-tight text-ink", isWide ? "text-[0.9375rem] font-semibold" : "text-xs font-semibold")}>
          {isWide ? coder.name : coder.name.split(" ")[0]}
          {!isWide && <motion.span style={{ opacity: totalOpacity }} className="text-sm font-extrabold tabular-nums">{total(coder).toFixed(1)}k</motion.span>}
        </span>
      </motion.div>
      {row === 0 && (
        <motion.span style={{ scale: crownScale, rotate: -18, top: layout.rowY[0] - 14, left: isWide ? 92 : 2 }} className="absolute z-10">
          <Crown className="size-7 fill-[#f9a825] text-[#c77700] drop-shadow-md" />
        </motion.span>
      )}
      {isWide && (
        <motion.span style={{ opacity: totalOpacity, top: layout.rowY[row] + 8, height: layout.cellH, left: 756 }}
          className="absolute flex w-24 items-center justify-end text-xl font-extrabold text-ink tabular-nums">{total(coder).toFixed(1)}k</motion.span>
      )}
    </>
  );
}

function AddressWindow({ progress, layout }: { progress: MotionValue<number>; layout: Layout }) {
  const url = `leetcode.com/u/${handles[1]}`;
  const typed = useTransform(progress, [0.01, 0.13], ["15ch", `${url.length}ch`], clamp);
  const opacity = useTransform(progress, [0.16, 0.24], [1, 0], clamp);
  const scale = useTransform(progress, [0, 0.14, 0.24], [0.96, 1, 0.82], clamp);
  const width = Math.min(layout.w - 8, 640);
  return (
    <motion.div style={{ opacity, scale, width, left: (layout.w - width) / 2, top: layout.h * 0.14 }}
      className="absolute overflow-hidden rounded-2xl border border-ink/20 bg-white shadow-[0_40px_60px_-24px_rgb(124_45_8/0.55)]">
      <div className="flex items-end gap-2 bg-[#dee1e6] px-3.5 pt-2.5">
        <span className="flex gap-1.5 self-center pb-1.5"><i className="size-3 rounded-full bg-[#ff5f57]" /><i className="size-3 rounded-full bg-[#febc2e]" /><i className="size-3 rounded-full bg-[#28c840]" /></span>
        <span className="ml-2 flex items-center gap-2 rounded-t-[10px] bg-white px-3 py-2 text-xs font-medium text-[#202124]"><LeetCodeGlyph size={13} />{handles[1]}</span>
      </div>
      <div className="flex items-center gap-2.5 border-b border-[#dadce0] px-3 py-2 text-[#5f6368]">
        <ArrowLeft className="size-4" /><ArrowRight className="size-4 opacity-40" /><RotateCw className="size-4" />
        <span className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[#f1f3f4] px-3 py-1.5 font-mono text-[0.8125rem] font-semibold text-[#202124] sm:text-sm">
          <Search className="size-3.5 shrink-0" />
          <motion.span style={{ width: typed }} className="overflow-hidden whitespace-nowrap">{url}</motion.span>
          <span className="-ml-1.5 h-4 w-px bg-[#202124] motion-safe:animate-pulse" />
        </span>
      </div>
      <div className="grid gap-3 p-5 sm:p-7">
        <span className="h-3 w-2/5 rounded-full bg-ink/10" /><span className="h-3 w-4/5 rounded-full bg-ink/[0.07]" />
        <span className="h-20 rounded-xl bg-ink/[0.05] sm:h-28" />
      </div>
    </motion.div>
  );
}

function Stage({ progress, layout }: { progress: MotionValue<number>; layout: Layout }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setScale(Math.min(width / layout.w, height / layout.h, 1.45));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [layout]);
  const glassOpacity = useTransform(progress, [0.26, 0.34, 0.48, 0.54], [0, 1, 1, 0], clamp);
  const glassX = useTransform(progress, [0.3, 0.52], [layout.w * 0.12, layout.w * 0.68], clamp);
  const glassY = useTransform(progress, [0.3, 0.41, 0.52], [layout.h * 0.55, layout.h * 0.12, layout.h * 0.45], clamp);
  const inviteOpacity = useTransform(progress, [0.76, 0.84], [0, 1], clamp);
  const tabs = useTransform(progress, [0.16, 0.34], [1, 12], clamp);
  const tabLabel = useTransform(() => `${Math.round(tabs.get())} ${Math.round(tabs.get()) === 1 ? "tab" : "tabs"} open`);
  const tabOpacity = useTransform(progress, [0.18, 0.24, 0.5, 0.55], [0, 1, 1, 0], clamp);
  return (
    <div ref={box} aria-hidden className="relative min-h-0 w-full flex-1">
      <div className="absolute top-1/2 left-1/2" style={{ width: layout.w, height: layout.h, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <AddressWindow progress={progress} layout={layout} />
        {sampleCoders.map((coder, row) => <BoardRow key={coder.rank} row={row} progress={progress} layout={layout} />)}
        {Array.from({ length: 12 }, (_, index) => <Chip key={index} index={index} progress={progress} layout={layout} />)}
        <motion.div style={{ opacity: glassOpacity, x: glassX, y: glassY }} className="pointer-events-none absolute top-0 left-0">
          <Image src="/art/magnifier.webp" alt="" width={320} height={291} sizes="160px" className="h-auto w-28 drop-shadow-[0_18px_14px_rgb(124_45_8/0.4)] sm:w-40" />
        </motion.div>
        <motion.div style={{ opacity: tabOpacity }} className="absolute inset-x-0 bottom-0 flex justify-center">
          <motion.span className="rounded-full bg-ink px-4 py-2 font-mono text-xs font-bold text-cream-high tabular-nums shadow-lg">{tabLabel}</motion.span>
        </motion.div>
        <motion.div style={{ opacity: inviteOpacity }} className="absolute inset-x-0 top-5 flex justify-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-cream-high shadow-lg">Placement Prep ’26 <span className="font-mono text-solar">PP26-XY</span> · sample group</span>
        </motion.div>
      </div>
    </div>
  );
}

// Scroll-linked offsets must stay within 0..1, so the first and last chapters hold at the ends.
const chapterTiming = [
  { range: [0, 0.01, 0.14, 0.18], opacity: [1, 1, 1, 0], y: [0, 0, 0, -24], bar: [0, 0.18] },
  { range: [0.2, 0.25, 0.48, 0.52], opacity: [0, 1, 1, 0], y: [24, 0, 0, -24], bar: [0.18, 0.52] },
  { range: [0.54, 0.59, 0.99, 1], opacity: [0, 1, 1, 1], y: [24, 0, 0, 0], bar: [0.52, 0.86] },
];

function Chapter({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const timing = chapterTiming[index];
  const opacity = useTransform(progress, timing.range, timing.opacity, clamp);
  const y = useTransform(progress, timing.range, timing.y, clamp);
  return (
    <motion.div style={{ opacity, y }} className="col-start-1 row-start-1 grid content-start justify-items-center gap-3">
      <p className="font-sans max-w-3xl text-balance text-[2rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-ink sm:text-[3.5rem] [@media(max-height:500px)]:text-2xl">{chapters[index].title}</p>
      <p className="max-w-lg text-pretty text-[0.9375rem] font-medium text-ink/80 sm:text-lg [@media(max-height:500px)]:hidden">{chapters[index].text}</p>
    </motion.div>
  );
}

function ProgressBar({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const scaleX = useTransform(progress, chapterTiming[index].bar, [0, 1], clamp);
  return <span className="h-1 w-12 overflow-hidden rounded-full bg-ink/15"><motion.span style={{ scaleX }} className="block h-full origin-left bg-ink" /></span>;
}

export function StalkingStory() {
  const section = useRef<HTMLElement>(null);
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 639px)");
  const layout = phone ? narrow : wide;
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  // The spring smooths wheel steps. It also keeps every layer on the main thread:
  // Framer's native scroll timelines left faded-out layers visible here.
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.0005 });

  if (reduce) {
    return (
      <section ref={section} aria-labelledby="story-title" className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-12 text-center">
        <h2 id="story-title" className="font-display text-4xl font-extrabold text-ink">Stop stalking. Start competing.</h2>
        <p className="font-medium text-muted">{chapters[0].text} {chapters[1].text} {chapters[2].text}</p>
        <ol aria-label="Sample group leaderboard" className="glass-card grid list-none p-3 text-left">
          {sampleCoders.map((coder) => (
            <li key={coder.rank} className="flex justify-between gap-3 px-3 py-2 font-semibold text-ink"><span>{coder.rank}. {coder.name}</span><span>{total(coder).toFixed(1)}k</span></li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section ref={section} aria-labelledby="story-title" className="relative h-[380vh]">
      <h2 id="story-title" className="sr-only">Stop stalking. Start competing.</h2>
      <p className="sr-only">{chapters.map((chapter) => `${chapter.title} ${chapter.text}`).join(" ")}</p>
      <div className="sticky top-0 flex h-dvh flex-col gap-4 overflow-hidden px-2 pt-10 pb-6 sm:pt-14 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:pt-3 [@media(max-height:500px)]:pb-2">
        <div aria-hidden className="grid shrink-0 gap-4 px-4 text-center">
          <div className="grid grid-cols-1 justify-items-center">
            {chapters.map((chapter, index) => <Chapter key={chapter.title} index={index} progress={progress} />)}
          </div>
          <div className="flex justify-center gap-2">
            {chapters.map((chapter, index) => <ProgressBar key={chapter.title} index={index} progress={progress} />)}
          </div>
        </div>
        <Stage key={phone ? "phone" : "wide"} progress={progress} layout={layout} />
      </div>
    </section>
  );
}
