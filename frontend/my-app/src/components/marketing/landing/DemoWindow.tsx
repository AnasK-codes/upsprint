"use client";

import { Fragment } from "react";
import { ChevronDown, Crown, Settings, ShieldCheck, Trophy, User, Users } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { AnimatedList } from "@/components/ui/animated-list";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { CoderAvatar } from "@/components/CoderAvatar";
import { cn } from "@/utils/cn";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph, BoltMark } from "./icons";
import { CountUp } from "./CountUp";
import { sampleCoders, total, type SampleCoder } from "./sample-data";
import { useDemoView, type DemoView } from "./view-context";

const sidebar: { view: DemoView; label: string; icon: typeof Trophy }[] = [
  { view: "leaderboard", label: "Leaderboard", icon: Trophy },
  { view: "coders", label: "My Profile", icon: User },
  { view: "groups", label: "Study Groups", icon: Users },
  { view: "settings", label: "Settings", icon: Settings },
];

const grid = "grid grid-cols-[2.25rem_minmax(0,1fr)_3.5rem_3.5rem_3.5rem_3.25rem] items-center gap-x-2 sm:grid-cols-[2.5rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem_4rem]";
const rankStyle = ["bg-cream-high text-ink shadow-sm", "bg-cream-high/80 text-muted", "bg-solar/45 text-ink", "text-muted"];

function Score({ glyph, value, strong }: { glyph: React.ReactNode; value: number; strong: boolean }) {
  return (
    <span className={cn("inline-flex items-center justify-center gap-1.5 font-mono text-[0.8125rem] font-semibold tabular-nums", strong ? "text-ink" : "text-muted")}>
      {glyph}<CountUp value={value} suffix="k" decimals={1} />
    </span>
  );
}

function Row({ coder }: { coder: SampleCoder }) {
  const first = coder.rank === 1;
  return (
    <div className={cn(grid, "rounded-xl py-2.5 pl-3 pr-4", first ? "bg-cream-high/60" : "hover:bg-cream-high/40")}>
      <span className={cn("inline-flex size-6 items-center justify-center rounded-full font-mono text-xs font-semibold", rankStyle[coder.rank - 1])}>{coder.rank}</span>
      <span className="flex min-w-0 items-center gap-2.5">
        <CoderAvatar name={coder.name.replace(" (You)", "")} size={28} className="size-7 shrink-0 border border-cream-high [&>span]:bg-solar/30 [&>span]:text-[0.625rem] [&>span]:font-bold [&>span]:text-ink" />
        <span className="truncate text-sm font-semibold text-ink">{coder.name}</span>
        {first && <Crown className="size-4 shrink-0 fill-solar text-solar" aria-label="Top coder" />}
      </span>
      <Score glyph={<LeetCodeGlyph size={12} />} value={coder.leetcode} strong={first} />
      <Score glyph={<CodeforcesGlyph size={12} />} value={coder.codeforces} strong={first} />
      <Score glyph={<CodeChefGlyph size={12} />} value={coder.codechef} strong={first} />
      <span className="text-right text-sm font-bold tabular-nums text-ink"><CountUp value={total(coder)} suffix="k" decimals={1} /></span>
    </div>
  );
}

function LeaderboardPanel() {
  const reduce = useReducedMotion();
  const rows = [...sampleCoders].reverse(); // AnimatedList prepends, so the leader lands on top
  return (
    <div role="table" aria-label="Sample leaderboard" className="min-w-[30rem]">
      <div role="row" className={cn(grid, "pb-2 pl-3 pr-4 text-xs font-semibold text-muted")}>
        <span role="columnheader">#</span>
        <span role="columnheader">Coder</span>
        <span role="columnheader" className="flex justify-center"><LeetCodeGlyph /><span className="sr-only">LeetCode</span></span>
        <span role="columnheader" className="flex justify-center"><CodeforcesGlyph /><span className="sr-only">Codeforces</span></span>
        <span role="columnheader" className="flex justify-center"><CodeChefGlyph /><span className="sr-only">CodeChef</span></span>
        <span role="columnheader" className="text-right">Total</span>
      </div>
      <div className="min-h-[13.5rem]">
        {reduce ? (
          <div className="flex flex-col gap-1.5">{sampleCoders.map((coder) => <Row key={coder.rank} coder={coder} />)}</div>
        ) : (
          <AnimatedList delay={650} className="items-stretch gap-1.5">
            {rows.map((coder) => <Row key={coder.rank} coder={coder} />)}
          </AnimatedList>
        )}
      </div>
    </div>
  );
}

const panelTitle = "font-display text-lg font-bold text-ink";
const sub = "text-xs text-muted";
const tile = "rounded-2xl border border-ink/10 bg-cream-high/70 p-3.5";

function CodersPanel() {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-3">
        <div className="flex items-center gap-3">
          <CoderAvatar name="Anas Khan" size={40} className="size-10 border border-cream-high [&>span]:bg-solar/30 [&>span]:font-bold [&>span]:text-ink" />
          <div>
            <p className="flex flex-wrap items-center gap-2"><span className={panelTitle}>Anas Khan</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-verified/20 px-2 py-0.5 text-xs font-semibold text-success"><ShieldCheck className="size-3.5" aria-hidden />Verified</span></p>
            <p className={sub}>Sample profile · 14d daily coding streak</p>
          </div>
        </div>
        <span className="font-mono text-sm font-bold tabular-nums text-ink">4.3k pts</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["LeetCode", "1.8k pts", "342 solved"], ["Codeforces", "1.4k pts", "1,642 peak rating"], ["CodeChef", "1.1k pts", "4★ · 1,310 rating"]].map(([name, pts, detail]) => (
          <div key={name} className={cn(tile, "grid gap-1")}>
            <span className="text-xs font-semibold text-muted">{name}</span>
            <span className="font-display text-lg font-bold tabular-nums text-ink">{pts}</span>
            <span className="font-mono text-xs text-muted">{detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GroupsPanel() {
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between border-b border-ink/10 pb-2"><span className={panelTitle}>Private Study Groups</span><span className="text-xs font-semibold text-muted">Invite-code only</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[["Placement Prep '26", "12 members", "PP26-X9"], ["ICPC Regional Grind", "8 members", "ICPC-42"]].map(([name, meta, code]) => (
          <div key={name} className={cn(tile, "flex items-center justify-between gap-3")}>
            <div><p className="text-sm font-semibold text-ink">{name}</p><p className={sub}>{meta} · sample group</p></div>
            <span className="rounded-full bg-cream px-2.5 py-1 font-mono text-xs font-semibold text-ink">{code}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function InsightsPanel() {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-2">
        <span className={panelTitle}>Platform &amp; Streak Insights</span>
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">Progress Dashboard · Coming soon</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={cn(tile, "grid gap-1.5")}><span className="text-xs font-semibold text-muted">Streaks</span><span className="text-sm font-semibold text-ink">One streak across platforms</span><span className={sub}>Daily practice on your linked accounts keeps your streak going.</span></div>
        <div className={cn(tile, "grid gap-1.5")}><span className="text-xs font-semibold text-muted">Contest reminders</span><span className="text-sm font-semibold text-ink"><AnimatedShinyText>Coming soon</AnimatedShinyText></span><span className={sub}>Calendar alerts for upcoming contests on the platforms you follow.</span></div>
      </div>
    </div>
  );
}

function SettingsPanel() {
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between border-b border-ink/10 pb-2"><span className={panelTitle}>Sync &amp; Privacy</span><span className="text-xs font-semibold text-success">Free · No paywalls</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={cn(tile, "flex items-center justify-between gap-2")}><div><p className="text-sm font-semibold text-ink">Profile visibility</p><p className={sub}>Public boards or groups only</p></div><span aria-hidden className="size-2.5 rounded-full bg-verified" /></div>
        <div className={cn(tile, "flex items-center justify-between gap-2")}><div><p className="text-sm font-semibold text-ink">Auto-sync</p><p className={sub}>Refreshes every few hours</p></div><span className="font-mono text-xs font-semibold text-ink">Active</span></div>
      </div>
    </div>
  );
}

export function DemoWindow() {
  const { view, setView } = useDemoView();
  const active = view;
  return (
    <div id="app-preview" className="glass-window overflow-hidden" aria-label="Sample leaderboard preview">
      <div className="flex items-center justify-between gap-4 border-b border-ink/10 px-6 py-3.5">
        <div className="flex items-center gap-2.5"><BoltMark size={24} /><span className="font-display text-sm font-bold text-ink">UpSprint</span></div>
        <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-cream-high/55 px-3 py-1 text-xs font-semibold text-ink">
          <span aria-hidden className="size-2 rounded-full bg-verified" />Sample data · This Month<ChevronDown className="size-3.5 text-muted" aria-hidden />
        </span>
      </div>
      <div className="grid md:grid-cols-12">
        <aside className="flex gap-1.5 overflow-x-auto border-b border-ink/10 p-4 md:col-span-3 md:flex-col md:border-r md:border-b-0" aria-label="Preview sections">
          {sidebar.map(({ view: target, label, icon: Icon }) => {
            return (
              <button key={target} type="button" aria-pressed={active === target} onClick={() => setView(target)}
                className={cn("flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-accent",
                  active === target ? "bg-cream-high/85 text-ink shadow-sm" : "text-muted hover:bg-cream-high/45 hover:text-ink")}>
                <Icon className="size-4" aria-hidden />{label}
              </button>
            );
          })}
        </aside>
        <div className="overflow-x-auto p-4 sm:p-5 md:col-span-9">
          <Fragment key={view}>
            {view === "leaderboard" && <LeaderboardPanel />}
            {view === "coders" && <CodersPanel />}
            {view === "groups" && <GroupsPanel />}
            {view === "insights" && <InsightsPanel />}
            {view === "settings" && <SettingsPanel />}
          </Fragment>
        </div>
      </div>
    </div>
  );
}
