import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight, Check, CheckCircle2 } from "lucide-react";
import { AppBackground } from "@/components/AppBackground";
import { CollegeInterest } from "@/components/marketing/CollegeInterest";
import { HeroEmphasis } from "@/components/marketing/HeroEffects";
import { HoverComet } from "@/components/HoverComet";
import { LiveRanks } from "@/components/marketing/LiveRanks";
import { MarketingActions } from "@/components/marketing/MarketingActions";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { Badge } from "@/components/ui/badge";
import { API_BASE, type LeaderboardEntry, type PublicStats } from "@/services/api";
import { siteUrl } from "@/utils/site";

const title = "UpSprint | Track coding progress and compete with friends";
const description = "Link LeetCode, Codeforces, and CodeChef to track your practice, build streaks, and compete on public and private leaderboards.";

export const metadata: Metadata = {
  title,
  description,
  alternates: siteUrl ? { canonical: siteUrl.href } : undefined,
  openGraph: { title, description, type: "website", ...(siteUrl && { url: siteUrl.href }) },
  twitter: { card: "summary_large_image", title, description },
};

const shell = "mx-auto w-full max-w-6xl px-gutter sm:px-6";
const heading = "text-balance text-3xl font-semibold tracking-tight sm:text-4xl";
const platforms = ["LeetCode", "Codeforces", "CodeChef"] as const;
const numbers = new Intl.NumberFormat("en");

async function publicData<T>(path: string, timeout = 1_500) {
  try {
    const api = process.env.INTERNAL_API_URL || API_BASE;
    const response = await fetch(`${api}${path}`, { next: { revalidate: 120 }, signal: AbortSignal.timeout(timeout) });
    if (response.ok) return await response.json() as T;
  } catch {
    // The landing page remains available while the API starts or refreshes.
  }
}

async function StatsBar() {
  const counts = await publicData<PublicStats>("/stats/public", 400);
  if (!counts) return null;
  const metrics = [
    { label: "Coders with verified handles", value: counts.users, minimum: 100 },
    { label: "Verified handles", value: counts.linkedAccounts, minimum: 100 },
    { label: "Problems tracked", value: counts.problemsTracked, minimum: 1000 },
    { label: "Active streaks", value: counts.activeStreaks, minimum: 50 },
  ].filter(({ value, minimum }) => Number.isSafeInteger(value) && value >= minimum);
  if (!metrics.length) return null;
  return (
    <section aria-labelledby="stats-heading" className="border-y border-line bg-canvas">
      <div className={`${shell} py-8`}>
        <h2 id="stats-heading" className="sr-only">UpSprint in numbers</h2>
        <dl className="flex flex-wrap gap-x-12 gap-y-5">
          {metrics.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse gap-1">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-3xl font-semibold tracking-tight tabular-nums">{numbers.format(value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function HeroPreview() {
  const examples = [
    { rank: 1, name: "Club member", streak: "12 days", score: 820 },
    { rank: 2, name: "You", streak: "8 days", score: 760 },
    { rank: 3, name: "Study partner", streak: "5 days", score: 705 },
  ];
  return (
    <figure className="m-0 w-full min-w-0 overflow-hidden rounded-panel border border-line bg-surface">
      <figcaption className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div>
          <p className="font-semibold text-ink">Group leaderboard</p>
          <p className="mt-0.5 text-sm text-muted">Example ranking</p>
        </div>
      </figcaption>
      <table className="w-full table-fixed border-collapse text-left text-sm tabular-nums">
        <thead className="bg-canvas text-label text-muted">
          <tr>
            <th scope="col" className="w-[16%] py-2.5 pl-4 font-medium sm:pl-6">Rank</th>
            <th scope="col" className="w-[39%] px-1 font-medium">Coder</th>
            <th scope="col" className="w-[22%] px-1 text-right font-medium">Streak</th>
            <th scope="col" className="w-[23%] pr-4 text-right font-medium sm:pr-6">Score</th>
          </tr>
        </thead>
        <tbody>
          {examples.map(({ rank, name, streak, score }) => (
            <tr key={rank} className={`border-t border-line ${name === "You" ? "bg-accent-soft font-medium text-accent" : ""}`}>
              <td className="py-3 pl-4 sm:pl-6">{rank}</td>
              <th scope="row" className="px-1 text-left font-medium">{name}</th>
              <td className="px-1 text-right">{streak}</td>
              <td className="pr-4 text-right font-mono sm:pr-6">{score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

const steps = [
  ["Sign in", "Create your UpSprint account with Google."],
  ["Link your handles", "Add a coding platform and verify ownership when you’re ready to compete."],
  ["Start tracking", "Watch your stats sync, check your rank, and join a private group."],
];

const featureGroups = [
  {
    title: "One profile for your practice",
    description: "Check your ratings and streaks next to the handles that earned them.",
    items: ["Unified profile", "Practice streaks"],
  },
  {
    title: "A leaderboard for your group",
    description: "Compare results by platform, batch, or branch, or set up a private board for people you know.",
    items: ["Leaderboard filters", "Private groups"],
  },
  {
    title: "Choose who sees your rank",
    description: "Share your verified results on public boards and in groups, or keep your rankings inside your groups.",
    items: ["Leaderboard visibility"],
  },
];

const audiences = [
  { title: "Students preparing for placements", copy: "Track your practice across platforms while you prepare for coding interviews." },
  { title: "Study groups and friends", copy: "Use an invite code to start a private competition and compare progress." },
  { title: "College coding clubs", copy: "Give members a shared place to practise and run competitions across batches." },
];

async function LeaderboardPreview() {
  const rows = await publicData<LeaderboardEntry[]>("/leaderboard/top/5");
  return <LiveRanks initial={Array.isArray(rows) ? rows.slice(0, 5) : []} />;
}

export default async function Home() {
  await connection();
  // Resolve the proof bar before the first paint so its presence cannot shift the next section.
  const statsBar = await StatsBar();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "UpSprint",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    description,
    ...(siteUrl && { url: siteUrl.href }),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <AppBackground variant="hero">
        <section className={`${shell} grid items-center gap-9 py-16 md:grid-cols-[1fr_1.04fr] md:gap-8 md:py-24 lg:gap-14`} aria-labelledby="hero">
          <div>
            <h1 id="hero" className="max-w-[17ch] text-balance text-[clamp(2.45rem,4.8vw,4.1rem)] leading-[1.03] font-semibold tracking-tight">
              Your coding progress, in <HeroEmphasis>one place.</HeroEmphasis>
            </h1>
            <p className="mt-5 max-w-md text-pretty text-lg leading-relaxed text-muted">
              Link your LeetCode, Codeforces, and CodeChef handles to track your practice and compete with friends.
            </p>
            <div className="mt-7"><MarketingActions showLeaderboard /></div>
          </div>
          <HeroPreview />
        </section>
      </AppBackground>

      {statsBar}

      <section aria-labelledby="overview" className={`${shell} grid gap-6 py-16 md:grid-cols-[1fr_0.76fr] md:items-center md:gap-14 md:py-24`}>
        <div>
          <h2 id="overview" className={heading}>Three coding profiles. One view of your progress.</h2>
          <p className="mt-4 max-w-lg text-pretty text-lg text-muted">See your ratings, streaks, and rankings together.</p>
        </div>
        <ul className="grid divide-y divide-line border-y border-line">
          {platforms.map((platform) => (
            <li key={platform} className="flex items-center justify-between gap-3 py-3 text-sm font-medium sm:px-2">
              {platform}<Check aria-hidden className="size-4 shrink-0 text-accent" />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how" className="border-y border-line bg-surface">
        <div className={`${shell} py-14 md:py-20`}>
          <h2 id="how" className={heading}>Sign in. Link your handles. Start tracking.</h2>
          <ol className="mt-7 grid gap-2 sm:grid-cols-3 sm:gap-4">
            {steps.map(([name, copy]) => (
              <li key={name} className="rounded-panel bg-canvas px-5 py-4 sm:p-5">
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{copy}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm text-muted">Verified handles count toward competitions. You can sync unverified links privately.</p>
        </div>
      </section>

      <section aria-labelledby="features" className={`${shell} grid gap-7 py-16 md:py-24`}>
        <h2 id="features" className={heading}>Track your progress. Compete with your group.</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {featureGroups.map(({ title, description, items }, index) => {
            const content = (
              <article className="h-full rounded-panel border border-line bg-surface px-5 py-5 sm:px-6">
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-pretty text-sm leading-relaxed text-muted">{description}</p>
                <ul className="mt-4 grid gap-2 text-sm">
                  {items.map((item) => <li key={item} className="flex items-center gap-2"><CheckCircle2 aria-hidden className="size-4 text-success" />{item}</li>)}
                </ul>
              </article>
            );
            return index === 0 ? <HoverComet key={title}>{content}</HoverComet> : <div key={title}>{content}</div>;
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
          <Badge variant="secondary">Coming soon</Badge><span>Progress dashboard</span><span aria-hidden className="text-muted">·</span><span>Contest reminders</span>
        </div>
      </section>

      <section aria-labelledby="audience" className="bg-surface">
        <div className={`${shell} grid gap-8 py-14 md:grid-cols-[0.85fr_1.15fr] md:py-20`}>
          <div>
            <h2 id="audience" className={heading}>For students, friends, and coding clubs</h2>
            <div className="mt-5"><CollegeInterest /></div>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {audiences.map(({ title, copy }) => (
              <div key={title} className="py-3.5">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="live" className={`${shell} grid grid-cols-[minmax(0,1fr)] gap-6 py-16 md:py-24`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="live" className={heading}>See who’s leading.</h2>
            <p className="mt-3 text-muted">The top five on the public UpSprint leaderboard.</p>
          </div>
          <a href="/leaderboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
            Full leaderboard <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
        <Suspense fallback={<p role="status" className="text-sm text-muted">Loading rankings…</p>}><LeaderboardPreview /></Suspense>
      </section>

      <section aria-labelledby="faq" className="border-t border-line bg-surface">
        <div className={`${shell} grid gap-6 py-14 md:grid-cols-[0.65fr_1.35fr] md:py-20`}>
          <div>
            <h2 id="faq" className={heading}>Questions about UpSprint</h2>
          </div>
          <MarketingFaq />
        </div>
      </section>

      <section aria-labelledby="cta" className="bg-brand-deep text-white">
        <div className={`${shell} flex flex-wrap items-center justify-between gap-5 py-12 md:py-16`}>
          <h2 id="cta" className={heading}>Ready to see where you rank?</h2>
          <MarketingActions final />
        </div>
      </section>
    </>
  );
}
