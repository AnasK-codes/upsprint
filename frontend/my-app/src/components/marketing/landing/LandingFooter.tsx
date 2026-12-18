import Link from "next/link";
import { BoltMark, GitHubGlyph } from "./icons";

export function LandingFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 pt-6 pb-8 text-xs text-ink sm:px-6">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <BoltMark size={28} /><span className="font-display text-sm font-bold">UpSprint</span>
        </Link>
        <span>Built for coders. By coders.</span>
      </div>
      <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 font-medium">
        <Link href="/leaderboard" className="hover:underline">Leaderboard</Link>
        <Link href="/leaderboard?tab=groups" className="hover:underline">Study groups</Link>
        <a href="https://github.com/AnasK-codes/upsprint" aria-label="UpSprint on GitHub" rel="noopener noreferrer" target="_blank" className="hover:opacity-75"><GitHubGlyph /></a>
      </nav>
    </footer>
  );
}
