import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2, Flame, LineChart, ShieldCheck, Star, Trophy, Users } from "lucide-react";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { BlurFade } from "@/components/ui/blur-fade";
import { BorderBeam } from "@/components/ui/border-beam";
import SpotlightCard from "@/components/SpotlightCard";
import { cn } from "@/utils/cn";
import { CtaActions } from "./CtaActions";
import { CopyCodeButton } from "./CopyCodeButton";
import { SageOrbs } from "../illustrations";

const chip = "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold text-ink";
const h2 = "font-display text-[1.75rem] leading-8 font-extrabold tracking-[-0.02em] text-balance text-ink sm:text-[2.375rem] sm:leading-10";
const h3 = "font-display text-[1.75rem] leading-8 font-extrabold tracking-[-0.02em] text-ink sm:text-2xl sm:leading-7 sm:font-bold";
const copy = "text-[0.9375rem] leading-[1.45] font-medium text-muted";
const inset = "rounded-2xl border border-cream-high bg-cream-high/85 shadow-sm";

function Feature({ icon, tint, title, text }: { icon: React.ReactNode; tint: string; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", tint)}>{icon}</span>
      <div><p className="text-sm font-semibold text-ink">{title}</p><p className="text-xs text-muted">{text}</p></div>
    </li>
  );
}

export function RatingsAndVerification() {
  return (
    <section aria-labelledby="ratings-title" className="mx-auto w-full max-w-5xl px-4 pt-10 sm:px-6">
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <BlurFade inView className="lg:col-span-7">
          <SpotlightCard theme="light" spotlightColor="rgba(245, 158, 11, 0.28)" className="glass-window flex h-full flex-col justify-between gap-6 p-7 sm:p-8">
            <div className="grid gap-3">
              <span className={cn(chip, "w-fit border-leetcode/25 bg-leetcode/15")}><Star className="size-3.5 fill-leetcode text-leetcode" aria-hidden />Go beyond a single platform</span>
              <h2 id="ratings-title" className={h2}>Three rating systems. One fair race.</h2>
              <p className={cn(copy, "text-pretty")}>Combine your LeetCode, Codeforces, and CodeChef profiles into a unified leaderboard. Track your progress, compete with friends, and see where you stand across all platforms.</p>
            </div>
            <ul className="grid list-none gap-x-6 gap-y-4 sm:grid-cols-2">
              <Feature tint="bg-leetcode/20 text-leetcode" icon={<Trophy className="size-[1.125rem] fill-current" aria-hidden />} title="Unified Leaderboard" text="Across LeetCode, Codeforces & CodeChef" />
              <Feature tint="bg-solar/20 text-solar" icon={<Flame className="size-[1.125rem] fill-current" aria-hidden />} title="Streaks & Consistency" text="Track your active daily streaks" />
              <Feature tint="bg-solar/20 text-solar" icon={<Users className="size-[1.125rem] fill-current" aria-hidden />} title="Private Groups & Ranks" text="Invite-code study rooms" />
              <Feature tint="bg-verified/25 text-success" icon={<ShieldCheck className="size-[1.125rem]" aria-hidden />} title="Verified Ownership" text="One-time profile code proof" />
            </ul>
          </SpotlightCard>
        </BlurFade>

        <BlurFade inView delay={0.1} className="lg:col-span-5">
          <div data-tone="sage" className="glass-card relative flex h-full flex-col justify-between gap-5 overflow-hidden p-7 sm:p-8">
            <div className="relative z-10 grid gap-3">
              <span className={cn(chip, "w-fit border-verified/30 bg-verified/20")}><CheckCircle2 className="size-3.5 text-success" aria-hidden />Verified Ownership</span>
              <h3 className={h3}>Prove it’s really your handle</h3>
              <p className={copy}>Paste a temporary verification code into your LeetCode, Codeforces, or CodeChef profile. We confirm ownership and lock out impersonators.</p>
            </div>
            <div className={cn(inset, "relative z-10 grid gap-3 p-4")}>
              <div className="flex items-center justify-between gap-2 border-b border-ink/10 pb-2.5">
                <span className="text-xs font-semibold text-muted">Verification code</span>
                <span className="font-mono text-[0.8125rem] font-bold text-ink">UPSPRINT-8F2K</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">Ready to verify your handle?</span>
                <Link href="/profile" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-cream-high shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  Verify Handle <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
            <SageOrbs className="pointer-events-none absolute -right-5 -bottom-5 size-44 opacity-90" />
            <BorderBeam size={120} duration={9} colorFrom="#62b77a" colorTo="#f59e0b" borderWidth={1.5} />
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

export function GroupsAndRoadmap() {
  return (
    <section aria-labelledby="groups-title" className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <BlurFade inView>
          <div className="glass-card relative flex h-full flex-col justify-between gap-5 overflow-hidden p-7 sm:p-8">
            <div className="relative z-10 grid gap-3">
              <span className={cn(chip, "w-fit border-primary/25 bg-primary/15")}><Star className="size-3.5 fill-primary text-primary" aria-hidden />Private Study Groups</span>
              <h3 id="groups-title" className={h3}>Compete with your circle, not strangers</h3>
              <p className={cn(copy, "max-w-md")}>Spin up an invite-only leaderboard for your college batch, ICPC team, or placement prep squad in seconds.</p>
            </div>
            <div className="relative z-10 flex items-end justify-between gap-4 pt-2">
              <div className={cn(inset, "flex flex-1 flex-wrap items-center justify-between gap-3 p-4")}>
                <div><p className="text-sm font-semibold text-ink">Placement Prep ’26</p><p className="text-xs text-muted">Sample group · Invite code:</p></div>
                <CopyCodeButton code="PP26-XY" />
              </div>
              <Image src="/art/people.webp" alt="" width={360} height={299} sizes="140px" draggable={false} className="pointer-events-none -mr-1 -mb-1 hidden h-auto w-[8rem] shrink-0 select-none drop-shadow-[0_10px_8px_rgb(124_45_8/0.25)] sm:block" />
            </div>
          </div>
        </BlurFade>

        <BlurFade inView delay={0.1}>
          <div data-tone="roadmap" className="glass-card relative flex h-full flex-col justify-between gap-5 overflow-hidden p-7 sm:p-8">
            <div className="relative z-10 grid gap-3">
              <span className={cn(chip, "w-fit border-cream-high bg-cream-high/80")}><ShieldCheck className="size-3.5 text-solar" aria-hidden />100% Free · No Paywalls</span>
              <h3 className={h3}>Built in the open, shipped honestly</h3>
              <p className={cn(copy, "max-w-md")}>Core unified rankings, daily streaks, and private study groups are live and free today. Here is what is up next:</p>
            </div>
            <div className="relative z-10 flex items-end justify-between gap-4 pt-1">
              <ul className="grid flex-1 list-none gap-2.5">
                {[{ icon: LineChart, label: "Progress Dashboard" }, { icon: Bell, label: "Contest Reminders" }].map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center justify-between gap-3 rounded-2xl border border-cream-high bg-cream-high/80 px-4 py-3">
                    <span className="flex items-center gap-2.5 text-sm font-semibold whitespace-nowrap text-ink"><Icon className="size-4 text-solar" aria-hidden />{label}</span>
                    <AnimatedShinyText className="mx-0 text-xs font-semibold whitespace-nowrap text-muted">Coming soon</AnimatedShinyText>
                  </li>
                ))}
              </ul>
              <Image src="/art/calendar.webp" alt="" width={346} height={360} sizes="140px" draggable={false} className="pointer-events-none -mr-1 -mb-1 hidden h-auto w-[6rem] shrink-0 select-none drop-shadow-[0_10px_8px_rgb(124_45_8/0.25)] sm:block" />
            </div>
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
      <BlurFade inView>
        <div data-tone="clear" className="glass-card relative flex flex-col items-center gap-2.5 overflow-hidden px-8 py-5 text-center sm:px-10 sm:py-6">
          <h2 id="cta-title" className="font-display max-w-2xl text-balance text-[2.375rem] leading-[0.98] font-extrabold tracking-[-0.03em] text-ink sm:text-[2.375rem] sm:leading-10">
            Ready to put your three-platform grind in one race?
          </h2>
          <p className="max-w-xl text-pretty text-[0.9375rem] leading-relaxed font-medium text-muted">Link your handles in under a minute, verify ownership with a profile code, and invite your study group.</p>
          <CtaActions />
          <Image src="/art/blob.webp" alt="" width={360} height={328} sizes="130px" draggable={false} className="pointer-events-none absolute bottom-0 left-4 hidden h-auto w-28 select-none drop-shadow-[0_18px_14px_rgb(124_45_8/0.45)] lg:block" />
          <Image src="/art/wedge.webp" alt="" width={440} height={327} sizes="150px" draggable={false} className="pointer-events-none absolute right-3 bottom-0 hidden h-auto w-36 select-none drop-shadow-[0_18px_14px_rgb(124_45_8/0.45)] lg:block" />
          <BorderBeam size={140} duration={10} colorFrom="#f36b32" colorTo="#477be8" borderWidth={1.5} />
        </div>
      </BlurFade>
    </section>
  );
}
