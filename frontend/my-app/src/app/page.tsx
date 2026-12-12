import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { API_BASE, type LeaderboardEntry } from "@/services/api";
import HomeClient from "./HomeClient";

async function TopLeaderboard() {
  const apiUrl = process.env.INTERNAL_API_URL || API_BASE;
  let entries: LeaderboardEntry[] = [];
  try {
    const response = await fetch(`${apiUrl}/leaderboard/top/5`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(2_000),
    });
    if (response.ok) entries = await response.json();
  } catch {
    // The landing page remains available while the API is starting.
  }
  if (!entries.length) return null;

  return (
    <section aria-labelledby="top-leaderboard" className="mx-auto w-full max-w-2xl rounded-3xl border border-white/70 bg-white/70 px-6 py-5 text-left shadow-lg">
      <div className="flex items-center justify-between gap-3">
        <h2 id="top-leaderboard" className="text-lg font-bold text-slate-900">Top of the leaderboard</h2>
        <Link href="/leaderboard" className="text-sm font-semibold text-indigo-700">Full leaderboard</Link>
      </div>
      <ol className="mt-3 divide-y divide-slate-100">
        {entries.map((entry) => (
          <li key={entry.user.id} className="flex items-center justify-between gap-2 py-2 text-sm text-slate-700">
            <span>
              <span className="mr-3 font-semibold tabular-nums text-slate-500">#{entry.rank}</span>
              {entry.user.name || "Anonymous"}
            </span>
            <span className="font-semibold tabular-nums">{entry.score?.toFixed(2)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function Home() {
  await connection();
  return (
    <HomeClient leaderboard={
      <Suspense fallback={null}>
        <TopLeaderboard />
      </Suspense>
    } />
  );
}
