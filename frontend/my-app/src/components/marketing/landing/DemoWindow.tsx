"use client";

import { Fragment } from "react";
import { ChevronDown, Crown, Settings, ShieldCheck, Trophy, UserRound, UsersRound } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { AnimatedList } from "@/components/ui/animated-list";
import { CoderAvatar } from "@/components/CoderAvatar";
import type { LeaderboardEntry } from "@/services/api";
import { cn } from "@/utils/cn";
import { CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph, BoltMark } from "./icons";
import { CountUp } from "./CountUp";
import { sampleCoders, total, type SampleCoder } from "./sample-data";
import { useDemoView, type DemoView } from "./view-context";

const sidebar: { view: DemoView; label: string; icon: typeof Trophy }[] = [
  { view: "leaderboard", label: "Leaderboard", icon: Trophy },
  { view: "coders", label: "My Profile", icon: UserRound },
  { view: "groups", label: "Study Groups", icon: UsersRound },
  { view: "settings", label: "Settings", icon: Settings },
];

const grid = "grid grid-cols-[1.75rem_minmax(0,1fr)_2.6rem_2.6rem_2.6rem_2.8rem] items-center gap-x-1 min-[400px]:gap-x-1.5 sm:grid-cols-[2.75rem_minmax(0,1fr)_6rem_6rem_6rem_4.5rem] sm:gap-x-2 max-[359px]:grid-cols-[1.75rem_minmax(0,1fr)_2.8rem] max-[359px]:[&>:nth-child(n+3):nth-child(-n+5)]:hidden";
const rankStyle = [
  "bg-[#f9a825] text-white shadow-[0_2px_6px_rgb(249_168_37/45%)]",
  "bg-[#c9cdd6] text-white",
  "bg-[#f2873f] text-white shadow-[0_2px_6px_rgb(242_135_63/40%)]",
  "text-ink/80",
];
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const avatarTone = "border border-cream-high [&>span]:bg-solar/30 [&>span]:font-bold [&>span]:text-ink";

function Score({ glyph, value, strong }: { glyph: React.ReactNode; value: number; strong: boolean }) {
  return (
    <span className={cn("inline-flex items-center justify-center gap-2 text-[0.8125rem] tabular-nums text-ink/85 sm:text-[0.9375rem]", strong && "font-medium text-ink")}>
      <span className="hidden sm:inline-flex">{glyph}</span><CountUp value={value} suffix="k" decimals={1} />
    </span>
  );
}

function RankBadge({ rank }: { rank: number }) {
  return <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-[0.8125rem] font-bold", rankStyle[Math.min(rank, 4) - 1])}>{rank}</span>;
}

function Row({ coder }: { coder: SampleCoder }) {
  const first = coder.rank === 1;
  return (
    <div className={cn(grid, "rounded-2xl py-1.5 pl-2 pr-2 sm:pl-3 sm:pr-4", first ? "bg-[#fbe3b4]" : "border-b border-ink/[0.06]")}>
      <RankBadge rank={coder.rank} />
      <span className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <span className="hidden sm:contents"><CoderAvatar name={coder.name.replace(" (You)", "")} size={32} className={cn("size-8 shrink-0 [&>span]:text-xs", avatarTone)} /></span>
        <span className={cn("truncate text-sm text-ink sm:text-[0.9375rem]", first ? "font-bold" : "font-medium")}>{coder.name}</span>
        {first && <Crown className="size-4 shrink-0 fill-[#f5a524] text-[#f5a524]" aria-label="Top coder" />}
      </span>
      <Score glyph={<LeetCodeGlyph size={18} />} value={coder.leetcode} strong={first} />
      <Score glyph={<CodeforcesGlyph size={16} />} value={coder.codeforces} strong={first} />
      <Score glyph={<CodeChefGlyph size={20} />} value={coder.codechef} strong={first} />
      <span className="text-right text-base font-extrabold tabular-nums text-ink sm:text-[1.0625rem]"><CountUp value={total(coder)} suffix="k" decimals={1} /></span>
    </div>
  );
}

/** A real leaderboard entry. The public top-N endpoint exposes the combined score and which platforms are linked. */
function LiveRow({ entry, index }: { entry: LeaderboardEntry; index: number }) {
  const rank = entry.position ?? entry.rank ?? index + 1;
  const linked = new Set((entry.user.accounts ?? []).map((account) => account.platform.toLowerCase()));
  const name = entry.user.name || entry.user.handle || "UpSprint coder";
  const mark = (platform: string, glyph: React.ReactNode) => (
    <span className="inline-flex items-center justify-center text-muted">{linked.has(platform) ? glyph : <span aria-label="Not linked">–</span>}</span>
  );
  return (
    <div className={cn(grid, "rounded-2xl py-1.5 pl-2 pr-2 sm:pl-3 sm:pr-4", rank === 1 ? "bg-[#fbe3b4]" : "border-b border-ink/[0.06]")}>
      <RankBadge rank={rank} />
      <span className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <span className="hidden sm:contents"><CoderAvatar name={name} url={entry.user.avatarUrl} size={32} className={cn("size-8 shrink-0 [&>span]:text-xs", avatarTone)} /></span>
        <span className={cn("truncate text-sm text-ink sm:text-[0.9375rem]", rank === 1 ? "font-bold" : "font-medium")}>{name}</span>
        {rank === 1 && <Crown className="size-4 shrink-0 fill-[#f5a524] text-[#f5a524]" aria-label="Top coder" />}
      </span>
      {mark("leetcode", <LeetCodeGlyph size={18} />)}
      {mark("codeforces", <CodeforcesGlyph size={14} />)}
      {mark("codechef", <CodeChefGlyph size={20} />)}
      <span className="text-right text-[1.0625rem] font-extrabold tabular-nums text-ink">{entry.score !== undefined ? compact.format(entry.score) : "–"}</span>
    </div>
  );
}

function LeaderboardPanel({ live }: { live?: LeaderboardEntry[] }) {
  const reduce = useReducedMotion();
  const rows = [...sampleCoders].reverse(); // AnimatedList prepends, so the leader lands on top
  return (
    <div role="table" aria-label={live ? "Top coders on UpSprint" : "Sample leaderboard"} className="sm:min-w-[30rem]">
      <div role="row" className={cn(grid, "pb-2 pl-2 pr-2 text-sm font-medium text-muted sm:pl-3 sm:pr-4")}>
        <span role="columnheader">#</span>
        <span role="columnheader">Coder</span>
        <span role="columnheader" className="flex justify-center"><LeetCodeGlyph size={30} /><span className="sr-only">LeetCode</span></span>
        <span role="columnheader" className="flex justify-center"><CodeforcesGlyph size={26} /><span className="sr-only">Codeforces</span></span>
        <span role="columnheader" className="flex justify-center"><CodeChefGlyph size={34} /><span className="sr-only">CodeChef</span></span>
        <span role="columnheader" className="text-right">Total</span>
      </div>
      <div className="min-h-[9.5rem]">
        {live ? (
          <div className="flex flex-col gap-0.5">{live.map((entry, index) => <LiveRow key={entry.id} entry={entry} index={index} />)}</div>
        ) : reduce ? (
          <div className="flex flex-col gap-0.5">{sampleCoders.map((coder) => <Row key={coder.rank} coder={coder} />)}</div>
        ) : (
          <AnimatedList delay={650} className="items-stretch gap-0.5">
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
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">On your Progress Dashboard</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={cn(tile, "grid gap-1.5")}><span className="text-xs font-semibold text-muted">Streaks</span><span className="text-sm font-semibold text-ink">One streak across platforms</span><span className={sub}>Daily practice on your linked accounts keeps your streak going.</span></div>
        <div className={cn(tile, "grid gap-1.5")}><span className="text-xs font-semibold text-muted">Contest reminders</span><span className="text-sm font-semibold text-ink">Know before it starts</span><span className={sub}>Get reminded about upcoming contests on the platforms you verify or follow.</span></div>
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

export function DemoWindow({ live }: { live?: LeaderboardEntry[] }) {
  const { view, setView } = useDemoView();
  return (
    <div id="app-preview" className="glass-window overflow-hidden" aria-label={live ? "Live leaderboard preview" : "Sample leaderboard preview"}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 sm:gap-4 sm:px-6">
        <div className="flex items-center gap-4">
          <span aria-hidden className="hidden items-center gap-2 sm:flex"><i className="size-3.5 rounded-full bg-[#ff5f57]" /><i className="size-3.5 rounded-full bg-[#febc2e]" /><i className="size-3.5 rounded-full bg-[#28c840]" /></span>
          <span aria-hidden className="hidden h-6 w-px bg-ink/10 sm:block" />
          <span className="flex items-center gap-2.5"><BoltMark size={34} /><span className="font-display text-lg font-bold text-ink">UpSprint</span></span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink">
          <span aria-hidden className={cn("size-2.5 rounded-full", live ? "bg-verified" : "bg-[#f9a825]")} />{live ? <span>{"Live \u2022 Top 5"}</span> : <span>Sample data<span className="hidden sm:inline">{" \u2022 This Month"}</span></span>}<ChevronDown className="size-4 text-ink" aria-hidden />
        </span>
      </div>
      <div className="grid lg:grid-cols-[21%_minmax(0,1fr)]">
        <aside className="flex gap-1.5 overflow-x-auto px-4 pb-3 lg:flex-col lg:pt-0" aria-label="Preview sections">
          {sidebar.map(({ view: target, label, icon: Icon }) => (
            <button key={target} type="button" aria-pressed={view === target} onClick={() => setView(target)}
              className={cn("flex shrink-0 items-center gap-2.5 rounded-2xl whitespace-nowrap px-3.5 py-2.5 sm:gap-3 sm:px-4 text-left text-[0.9375rem] font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-accent",
                view === target ? "bg-cream-high/80 text-ink shadow-[0_1px_4px_rgb(120_53_15/8%)]" : "text-ink/75 hover:bg-cream-high/45 hover:text-ink")}>
              <Icon className="size-5 shrink-0" strokeWidth={1.9} aria-hidden /><span className={view === target ? undefined : "sr-only sm:not-sr-only"}>{label}</span>
            </button>
          ))}
        </aside>
        <div className="overflow-x-auto px-3 pb-3 lg:pr-4">
          <div className="min-h-full rounded-3xl bg-white/30 p-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/60%)] sm:p-3">
            <Fragment key={view}>
              {view === "leaderboard" && <LeaderboardPanel live={live} />}
              {view === "coders" && <CodersPanel />}
              {view === "groups" && <GroupsPanel />}
              {view === "insights" && <InsightsPanel />}
              {view === "settings" && <SettingsPanel />}
            </Fragment>
          </div>
        </div>
      </div>
    </div>
  );
}
