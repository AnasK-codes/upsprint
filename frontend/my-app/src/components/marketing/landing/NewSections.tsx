import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, ChartNoAxesColumn, EllipsisVertical, Globe, Plus, RotateCw, Search, ShieldCheck, Star, Users, X, Zap } from "lucide-react";
import { CoderAvatar } from "@/components/CoderAvatar";
import { BlurFade } from "@/components/ui/blur-fade";
import { cn } from "@/utils/cn";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "./icons";
import { sampleCoders, total } from "./sample-data";

const h2 = "font-display text-[1.75rem] leading-8 font-extrabold tracking-[-0.02em] text-balance text-ink sm:text-[2.375rem] sm:leading-10";
const cardTitle = "flex items-center gap-2.5 font-display text-xl font-bold text-ink";
const badge = "flex size-6 shrink-0 items-center justify-center rounded-full";
const rankTone = ["bg-[#f9a825] text-white", "bg-[#c9cdd6] text-white", "bg-[#f2873f] text-white", "text-ink/80"];

// Made-up handles that illustrate checking friends one URL at a time.
const oldTabs = [
  { handle: "rahul_21", glyph: <LeetCodeGlyph size={12} /> },
  { handle: "coder_rf", glyph: <CodeforcesGlyph size={11} /> },
  { handle: "ayushdev", glyph: <CodeChefGlyph size={13} /> },
];
const oldUrls = [
  { url: "leetcode.com/u/rahul_21", glyph: <LeetCodeGlyph size={14} /> },
  { url: "codeforces.com/profile/coder_rf", glyph: <CodeforcesGlyph size={13} /> },
  { url: "codechef.com/users/ayushdev", glyph: <CodeChefGlyph size={15} /> },
];

export function StopStalking() {
  return (
    <section aria-labelledby="stalking-title" className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
      <BlurFade inView className="grid gap-2 text-center">
        <h2 id="stalking-title" className={h2}>Stop stalking. Start competing.</h2>
        <p className="text-pretty text-[0.9375rem] leading-relaxed font-medium text-ink/85 sm:text-base">Checking on a friend shouldn’t mean typing their username into a URL, one site at a time. It’s awkward, and it’s a little gross.</p>
      </BlurFade>
      <div className="mt-5 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <BlurFade inView>
          <div className="glass-card relative flex h-full min-h-[15rem] flex-col gap-4 overflow-hidden p-6">
            <div className="grid gap-2">
              <h3 className={cardTitle}><span className={cn(badge, "border-2 border-ink text-danger")}><X className="size-3.5" strokeWidth={3} aria-hidden /></span>The old way</h3>
              <p className="text-sm leading-snug font-medium text-muted">Multiple tabs. Endless searching.<br />Still not sure if they’re on a streak?</p>
            </div>
            <div aria-hidden className="relative flex flex-1 flex-col pb-8">
              <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-ink/20 bg-white/80 shadow-[0_18px_30px_-10px_rgb(124_45_8/0.35)]">
                {/* Tab strip */}
                <div className="flex items-end bg-[#dee1e6] px-3 pt-2">
                  <span className="mr-3 flex shrink-0 gap-1.5 self-center pb-1">
                    <i className="size-3 rounded-full border border-black/10 bg-[#ff5f57]" /><i className="size-3 rounded-full border border-black/10 bg-[#febc2e]" /><i className="size-3 rounded-full border border-black/10 bg-[#28c840]" />
                  </span>
                  {oldTabs.map(({ handle, glyph }, index) => (
                    <span key={handle} className={cn("flex min-w-0 flex-1 items-center gap-1.5 rounded-t-[10px] px-2.5 py-1.5 text-[0.6875rem] font-medium", index === 0 ? "bg-white text-[#202124]" : "text-[#45474a]", index === 2 && "max-sm:hidden")}>
                      {glyph}<span className="truncate">{handle}</span><X className="ml-auto size-3 shrink-0 opacity-60" />
                    </span>
                  ))}
                  <span className="shrink-0 px-1.5 py-1.5 text-[0.6875rem] font-semibold text-[#45474a]">+9</span>
                  <Plus className="mb-1.5 size-3.5 shrink-0 text-[#45474a]" />
                </div>
                {/* Toolbar with the address bar */}
                <div className="flex items-center gap-2 border-b border-[#dadce0] bg-white px-2.5 py-1.5 text-[#5f6368]">
                  <ArrowLeft className="size-3.5 shrink-0" /><ArrowRight className="size-3.5 shrink-0 opacity-40 max-sm:hidden" /><RotateCw className="size-3.5 shrink-0" />
                  <span className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[#f1f3f4] px-3 py-1 font-mono text-xs font-semibold text-[#202124]">
                    <Search className="size-3 shrink-0 text-[#5f6368]" /><span className="truncate">leetcode.com/u/rahul_<span className="ml-px inline-block h-3.5 w-px translate-y-0.5 bg-[#202124] motion-safe:animate-pulse" /></span>
                    <Star className="ml-auto size-3 shrink-0 text-[#5f6368]" />
                  </span>
                  <span className="size-5 shrink-0 rounded-full bg-[#1a73e8]" />
                  <EllipsisVertical className="size-3.5 shrink-0" />
                </div>
                <ul className="grid list-none grid-cols-1 p-1.5">
                  {oldUrls.map(({ url, glyph }) => (
                    <li key={url} className="flex items-center gap-2.5 border-b border-ink/[0.06] px-3 py-2 last:border-0">
                      {glyph}<span className="min-w-0 flex-1 truncate font-mono text-[0.6875rem] font-medium text-muted">{url}</span>
                      <span className="shrink-0 rounded-full border border-dashed border-ink/25 px-2 py-0.5 text-[0.625rem] font-semibold text-muted">streak ?</span>
                    </li>
                  ))}
                </ul>
              </div>
              <span className="absolute -right-2 -bottom-1 -rotate-6 bg-[#ffd97a] px-3 py-2 font-mono text-[0.6875rem] leading-snug font-semibold text-ink shadow-[0_8px_12px_rgb(124_45_8/0.25)]">who was<br />@coder_rf again?</span>
            </div>
            <Image src="/art/magnifier.webp" alt="" width={320} height={291} sizes="140px" draggable={false} className="pointer-events-none absolute top-2 right-3 hidden h-auto w-24 select-none drop-shadow-[0_10px_8px_rgb(124_45_8/0.25)] sm:block" />
          </div>
        </BlurFade>

        <BlurFade inView delay={0.1}>
          <div className="glass-card relative flex h-full flex-col gap-4 overflow-hidden p-6">
            <div className="grid gap-2">
              <h3 className={cardTitle}><span className={cn(badge, "bg-verified text-white")}><Check className="size-4" strokeWidth={3} aria-hidden /></span>With UpSprint</h3>
              <p className="text-sm leading-snug font-semibold text-ink">Join once with an invite code.<br />Everyone’s on one board.</p>
            </div>
            <ol aria-label="Sample group leaderboard" className="grid list-none rounded-2xl border border-cream-high bg-cream-high/70 p-1.5">
              {sampleCoders.map((coder) => (
                <li key={coder.rank} className={cn("flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm text-ink", coder.rank === 1 && "bg-[#fbe3b4] font-bold")}>
                  <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", rankTone[coder.rank - 1])}>{coder.rank}</span>
                  <CoderAvatar name={coder.name.replace(" (You)", "")} size={28} className="size-7 shrink-0 [&>span]:bg-solar/30 [&>span]:text-[0.625rem] [&>span]:font-bold [&>span]:text-ink" />
                  <span className="min-w-0 flex-1 truncate">{coder.name}</span>
                  <span className="font-extrabold tabular-nums">{total(coder).toFixed(1)}k</span>
                </li>
              ))}
            </ol>
            <p className="-mt-2 text-right text-[0.6875rem] font-medium text-muted">Sample group</p>
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

const option = "relative flex items-start gap-3 rounded-2xl border p-4 shadow-sm";

export function PrivacyChoice() {
  return (
    <section aria-labelledby="privacy-title" className="mx-auto grid w-full max-w-5xl items-center gap-8 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <BlurFade inView className="grid gap-4">
        <div className="flex items-center gap-6">
          <h2 id="privacy-title" className={cn(h2, "max-w-[24rem]")}>Compete openly, or only with your circle.</h2>
          <span aria-hidden className="hidden h-px flex-1 bg-ink/20 sm:block" />
        </div>
        <p className="max-w-[22rem] text-base leading-snug font-medium text-ink/85">You choose where your UpSprint ranking and profile show up.</p>
        <ul className="grid list-none gap-3 sm:grid-cols-2">
          <li className={cn(option, "border-cream-high bg-cream-high/75")}>
            <Globe className="size-8 shrink-0 text-primary" aria-hidden />
            <div className="grid gap-1.5"><p className="text-sm font-bold text-ink">Public and groups</p><p className="text-xs font-medium text-muted">Appear on public leaderboards and in your groups.</p></div>
          </li>
          <li className={cn(option, "border-verified bg-[#eaf2c4]/85")}>
            <Users className="size-8 shrink-0 fill-verified/70 text-success" aria-hidden />
            <div className="grid gap-1.5 pr-4"><p className="text-sm font-bold text-ink">Groups only</p><p className="text-xs font-medium text-muted">Hidden from public leaderboards, search and your public profile.</p></div>
            <span className="absolute top-2.5 right-2.5 flex size-5 items-center justify-center rounded-full bg-success text-white"><Check className="size-3" strokeWidth={3.5} aria-hidden /></span>
          </li>
        </ul>
      </BlurFade>
      <BlurFade inView delay={0.1} className="hidden justify-center lg:flex">
        <Image src="/art/lock-shield.webp" alt="" width={640} height={571} sizes="320px" draggable={false} className="h-auto w-full max-w-[20rem] select-none drop-shadow-[0_14px_12px_rgb(124_45_8/0.25)]" />
      </BlurFade>
    </section>
  );
}

const reasons = [
  { icon: <Zap className="size-6 fill-leetcode text-leetcode" aria-hidden />, title: "One board, not twelve tabs", text: "Four friends on three sites is twelve profiles. Now it’s one page." },
  { icon: <ShieldCheck className="size-6 fill-leetcode/50 text-warning" aria-hidden />, title: "No fake flexing", text: "Verified handles stop people claiming someone else’s profile." },
  { icon: <ChartNoAxesColumn className="size-6 text-ink" strokeWidth={4} aria-hidden />, title: "One streak everywhere", text: "Practice on any linked platform keeps it alive." },
  { icon: <Star className="size-6 fill-leetcode text-leetcode" aria-hidden />, title: "See your own progress", text: "Activity heatmap, rating history and goals in one place." },
];

export function MoreReasons() {
  return (
    <section aria-labelledby="reasons-title" className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
      <h2 id="reasons-title" className="font-display text-center text-2xl font-extrabold tracking-[-0.02em] text-ink">More reasons to choose UpSprint</h2>
      <ul className="mt-3 grid list-none gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {reasons.map((reason, index) => (
          <li key={reason.title}>
            <BlurFade inView delay={index * 0.05} className="h-full">
              <div className="glass-card flex h-full items-start gap-3 p-4" style={{ borderRadius: 20 }}>
                <span className="shrink-0">{reason.icon}</span>
                <div className="grid gap-1.5"><h3 className="text-[0.8125rem] font-bold text-ink">{reason.title}</h3><p className="text-xs leading-snug font-medium text-muted">{reason.text}</p></div>
              </div>
            </BlurFade>
          </li>
        ))}
      </ul>
    </section>
  );
}
