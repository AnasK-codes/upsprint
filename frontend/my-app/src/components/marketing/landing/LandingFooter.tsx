import Link from "next/link";
import { BoltMark, GitHubGlyph } from "./icons";

/** Sits on the dark closing stage. */
export function LandingFooter() {
  return (
    <footer className="relative w-full text-[#fff4e2]">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-t border-white/15 px-6 pt-5 text-xs">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f9a825]">
          <span className="rounded-full ring-1 ring-white/30"><BoltMark size={28} /></span><span className="font-display text-sm font-bold">UpSprint</span>
        </Link>
        <nav aria-label="Footer" className="flex items-center gap-4">
          <Link href="/privacy" className="hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f9a825]">Privacy</Link>
          <Link href="/terms" className="hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f9a825]">Terms</Link>
          <a href="https://github.com/AnasK-codes/upsprint" aria-label="UpSprint on GitHub" rel="noopener noreferrer" target="_blank" className="hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f9a825]"><GitHubGlyph /></a>
        </nav>
      </div>
      <p aria-hidden className="font-display bg-gradient-to-b from-[#fff4e2]/30 to-[#fff4e2]/[0.04] bg-clip-text px-4 pb-[0.12em] text-center text-[min(20vw,30vh)] leading-[1.05] font-extrabold tracking-[-0.04em] text-transparent select-none">UpSprint</p>
    </footer>
  );
}
