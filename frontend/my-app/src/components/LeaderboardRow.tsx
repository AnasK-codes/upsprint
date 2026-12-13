import { motion, useReducedMotion } from "framer-motion";
import { LeaderboardEntry } from "@/services/api";
import Link from "next/link";
import { Crown, Medal, Trophy, Flame, TrendingUp } from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import Tooltip from "./Tooltip";

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  index: number;
  type?:
    | "score"
    | "streak"
    | "activity_7d"
    | "activity_today"
    | "leetcode_streak"
    | "total_solved"
    | "contest_rating";
  highlighted?: boolean;
}

import { memo } from "react";

const LeaderboardRow = memo(function LeaderboardRow({
  entry,
  type = "score",
  highlighted = false,
}: LeaderboardRowProps) {
  const isTop3 = entry.rank <= 3;
  const reducedMotion = useReducedMotion();

  // Streak Logic
  const steakValue = entry.currentStreak || entry.score || 0; // Use score if type implies it holds the value
  const isStreakBroken =
    (type === "streak" || type === "leetcode_streak") &&
    steakValue === 0 &&
    (entry.totalActiveDays || 0) > 0;

  const streak =
    type === "leetcode_streak" ? entry.score || 0 : entry.currentStreak || 0;
  const streakColor = streak >= 30 ? "text-accent" : streak >= 3 ? "text-warning" : "text-muted";

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return (
          <Crown className="w-5 h-5 text-success fill-current" />
        );
      case 2:
        return <Medal className="w-5 h-5 text-muted fill-slate-400" />;
      case 3:
        return <Trophy className="w-5 h-5 text-warning fill-orange-400" />;
      default:
        return (
          <span className="text-muted font-mono font-medium w-6 text-center">
            {rank}
          </span>
        );
    }
  };

  const renderValue = () => {
    if (type === "streak" || type === "leetcode_streak") {
      return (
        <Tooltip
          content={
            <div className="text-center">
              <p className="font-bold">{streak} day streak</p>
              {isStreakBroken && (
                <p className="text-red-300 text-[10px] mt-1">Streak lost!</p>
              )}
            </div>
          }
        >
          <div className="flex flex-col items-end cursor-help">
            <div
              className={clsx(
                "flex items-center gap-1.5 font-bold transition-colors",
                streakColor,
              )}
            >
              <Flame className="size-4 fill-current" />
              <span>{streak}</span>
            </div>
          </div>
        </Tooltip>
      );
    }

    if (type === "activity_7d" || type === "activity_today") {
      return (
        <div className="flex items-center gap-1.5 text-accent font-bold">
          <TrendingUp className="w-4 h-4" />
          <span>{entry.score}</span>
        </div>
      );
    }

    if (type === "total_solved") {
      return (
        <div className="flex items-center gap-1.5 text-success font-bold">
          <span>{entry.score}</span>
          <span className="text-xs font-medium text-muted uppercase">
            Solved
          </span>
        </div>
      );
    }

    if (type === "contest_rating") {
      return (
        <div className="flex items-center gap-1.5 text-accent font-bold">
          <span className="text-xs">Rating:</span>
          <span>{entry.score}</span>
        </div>
      );
    }

    // Platform Specific Scores
    if (entry.scoreType === "leetcode") {
      return (
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5 text-warning font-bold">
            <span className="text-xs text-warning">Rating:</span>
            <span>{Math.round(entry.score || 0)}</span>
          </div>
        </div>
      );
    }

    if (entry.scoreType === "codeforces") {
      return (
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5 text-accent font-bold">
            <span className="text-xs text-accent">Rating:</span>
            <span>{entry.score}</span>
          </div>
        </div>
      );
    }

    if (entry.scoreType === "codechef") {
      return (
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5 text-warning font-bold">
            <span className="text-xs text-warning">Rating:</span>
            <span>{entry.score}</span>
          </div>
        </div>
      );
    }

    // Default Score
    return (
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-1.5 text-accent font-bold">
          <TrendingUp className="w-4 h-4" />
          <span>{(entry.score || 0).toFixed(2)}</span>
        </div>
        {entry.rank === 1 && (
          <span className="text-[10px] font-semibold text-success uppercase tracking-tight">
            Current Leader
          </span>
        )}
      </div>
    );
  };

  return (
    <motion.div
      layout={reducedMotion ? false : "position"}
      aria-current={highlighted ? "true" : undefined}
      initial={reducedMotion ? false : { opacity: 0 }}
      exit={{ opacity: 0 }}
      animate={{
        opacity: isStreakBroken ? 0.7 : 1,
      }}
      transition={{
        layout: { duration: reducedMotion ? 0 : 0.2, ease: "easeOut" },
        duration: reducedMotion ? 0 : 0.2,
        ease: "easeOut",
      }}
      className={twMerge(
        "relative mb-3 flex items-center rounded-panel border border-line p-4",
        highlighted ? "bg-accent-soft" : "bg-surface",
        isStreakBroken
          ? "grayscale-[0.5] border-dashed border-slate-300/50"
          : "shadow-sm",
      )}
    >
      {/* Rank Indicator */}
      <div className="flex-shrink-0 w-12 flex justify-center items-center">
        <div
          className={clsx(
            "w-8 h-8 flex items-center justify-center rounded-full",
            isTop3 ? "bg-surface shadow-sm" : "bg-hover",
          )}
        >
          {getRankIcon(entry.rank)}
        </div>
      </div>

      {/* User Info */}
      <div className="flex-1 ml-4 min-w-0">
        <Link href={`/user/${entry.user.id}`} className="block group">
          <div className="flex items-center gap-2">
            <span
              className={clsx(
                "font-bold truncate transition-colors",
                isStreakBroken
                  ? "text-muted"
                  : "text-ink group-hover:text-accent",
              )}
            >
              {entry.user.name}
            </span>
            {isTop3 && (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-surface/50 border border-black/5 text-ink/50"
              >
                Top {entry.rank}
              </span>
            )}
            {isStreakBroken && (
              <span className="text-[10px] bg-gray-200 text-muted px-2 py-0.5 rounded-full font-medium">
                Streak Broken
              </span>
            )}
          </div>
        </Link>
      </div>

      {/* Score / Streak / Value */}
      <div className="flex-shrink-0 text-right">{renderValue()}</div>
    </motion.div>
  );
});

export default LeaderboardRow;
