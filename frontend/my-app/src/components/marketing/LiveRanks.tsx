"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import dynamic from "next/dynamic";
import { api, type LeaderboardEntry } from "@/services/api";
import { testimonials } from "./testimonials";

const Testimonials = dynamic(() => import("@/components/ui/infinite-moving-cards").then((module) => module.InfiniteMovingCards));
const formatter = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

export function LiveRanks({ initial }: { initial: LeaderboardEntry[] }) {
  const [rows, setRows] = useState(initial);
  const [visible, setVisible] = useState(false);
  const target = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!target.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(target.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let controller: AbortController | undefined;
    function refresh() {
      if (document.hidden || controller) return;
      const request = new AbortController();
      controller = request;
      void api.getTopLeaderboard(5, request.signal).then((next) => {
        if (!request.signal.aborted) setRows(next);
      }).catch(() => {
        // Keep the last successful snapshot visible during transient failures.
      }).finally(() => { controller = undefined; });
    }
    const timer = setInterval(refresh, 30_000);
    if (!initial.length) refresh();
    return () => { clearInterval(timer); controller?.abort(); };
  }, [visible, initial.length]);

  return (
    <div ref={target} className="min-w-0">
      {rows.length ? (
        <ol className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
          {rows.map((entry) => (
            <motion.li key={entry.user.id} layout={reduce ? false : "position"} transition={{ duration: reduce ? 0 : 0.18 }}
              className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-4 py-3 text-sm sm:grid-cols-[3rem_1fr_auto] sm:px-5">
              <span className="tabular-nums text-muted">#{entry.rank}</span>
              <Link href={`/user/${entry.user.id}`} className="min-w-0 truncate font-medium hover:text-accent hover:underline">
                {entry.user.name || "Anonymous"}
              </Link>
              <span className="font-mono tabular-nums">{entry.score === undefined ? "—" : formatter.format(entry.score)}</span>
            </motion.li>
          ))}
        </ol>
      ) : <p className="rounded-panel border border-line p-5 text-muted">Rankings are temporarily unavailable here.</p>}
      {testimonials.length > 0 ? <Testimonials items={testimonials} speed="slow" className="mt-6" /> : rows.length > 0 && (
        <div className="mt-3 flex gap-4 overflow-x-auto rounded-control bg-hover px-4 py-2 text-label whitespace-nowrap text-muted"
          tabIndex={0} aria-label="Live ranking updates">
          {rows.map((entry) => (
            <span key={entry.user.id}><span className="font-medium text-accent">#{entry.rank}</span> {entry.user.name || "Anonymous"}</span>
          ))}
        </div>
      )}
    </div>
  );
}
