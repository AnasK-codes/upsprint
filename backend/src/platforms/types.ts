import type { Prisma } from "@prisma/client";

export const PLATFORM_NAMES = ["leetcode", "codeforces", "codechef", "atcoder"] as const;
export type PlatformName = (typeof PLATFORM_NAMES)[number];
/**
 * Platforms whose ratings feed the leaderboard score, and that have contests and activity to track.
 * AtCoder is connected, synced and shown on profiles and dashboards, but is not scored yet: giving
 * it a weight would change every existing user's rank, which is a product decision, not an adapter detail.
 */
export const RANKED_PLATFORMS = ["leetcode", "codeforces", "codechef"] as const;

export interface ContestStats {
  platform: PlatformName;
  contestId: string;
  contestName: string;
  date: Date;
  rank: number | null;
  oldRating: number | null;
  newRating: number | null;
}

/** Platform-independent snapshot fields. A null value means "not reported": the last known one is kept. */
export interface SnapshotStats {
  rating: number | null;
  rankTitle: string | null;
  problemsSolved: number | null;
  rawData: Prisma.InputJsonValue;
  maxRating?: number | null;
  /** null means the platform shows no rank; undefined means it could not be read, so the last one stays. */
  globalRank?: number | null;
  easy?: number | null;
  medium?: number | null;
  hard?: number | null;
  contests?: ContestStats[];
  tags?: Record<string, number>;
  /**
   * Submission heatmap (unix-seconds -> count). Only platforms that expose one
   * (LeetCode) set it; it switches on streak calculation and delta activity sync.
   */
  calendar?: Record<string, number>;
}

/** Adding a platform = implement this and register it in platforms/index.ts. */
export interface PlatformAdapter<Profile = unknown> {
  name: PlatformName;
  /** Fetch the public profile. Throws on any failure (callers rely on that). */
  fetchProfile(username: string, includeHistory?: boolean): Promise<Profile>;
  enrichStats?(username: string, stats: SnapshotStats): Promise<void>;
  /** Pure mapping from the platform profile to stored snapshot fields. */
  toStats(profile: Profile): SnapshotStats;
}
