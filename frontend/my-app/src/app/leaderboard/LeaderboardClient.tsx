"use client";

import { useEffect, useEffectEvent, useState, memo, useCallback } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, openLeaderboardStream, type GroupMetric, type Group } from "@/services/api";
import LeaderboardTable from "@/components/LeaderboardTable";
import Skeleton from "@/components/Skeleton";
import dynamic from "next/dynamic";

const GroupManagementModal = dynamic(
  () => import("@/components/GroupManagementModal"),
);
const GroupDetails = dynamic(() => import("@/components/GroupDetails"));
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Users } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppBackground } from "@/components/AppBackground";

import {
  BOARD_FILTER_OPTIONS, leaderboardHref, readBoardFilters, readBoardTab, type BoardFilter, type BoardTab,
} from "@/utils/leaderboardFilters";

const { batch: BATCH_OPTIONS, branch: BRANCH_OPTIONS, platform: PLATFORM_OPTIONS } = BOARD_FILTER_OPTIONS;

export default function LeaderboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = readBoardTab(searchParams);

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [metric, setMetric] = useState<GroupMetric>("score");

  const filters = readBoardFilters(searchParams);
  const pageKey = JSON.stringify([activeTab, filters, selectedGroupId, metric]);
  const [pageState, setPageState] = useState({ key: pageKey, value: 1 });
  const page = pageState.key === pageKey ? pageState.value : 1;
  function setPage(value: number | ((previous: number) => number)) {
    setPageState((previous) => ({
      key: pageKey,
      value: typeof value === "number" ? value : value(previous.key === pageKey ? previous.value : 1),
    }));
  }
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [jumping, setJumping] = useState(false);
  const pageSize = 20;
  const { user } = useAuth();
  const userId = user?.id;
  const { info } = useToast();
  const queryClient = useQueryClient();
  const platform = filters.platform.toLowerCase();
  const family = activeTab === "groups" ? selectedGroupId && userId ? `group:${selectedGroupId}` : null
    : activeTab === "daily" ? "streak"
      : activeTab === "leetcode" || platform !== "all" ? "platform" : "global";
  const streamBoard = family === "streak" ? `streak:${platform}`
    : family === "platform" ? `platform:${activeTab === "leetcode" ? "leetcode" : platform}`
      : family;
  const boardKey = streamBoard && !streamBoard.startsWith("group:")
    ? streamBoard + (filters.batch === "All" ? "" : `:batch:${filters.batch}`) +
      (filters.branch === "All" ? "" : `:branch:${filters.branch}`)
    : streamBoard;
  const scope = JSON.stringify([boardKey, activeTab, activeTab === "groups" ? [metric, userId] : null]);

  const result = useQuery({
    queryKey: ["leaderboard", scope, page],
    enabled: Boolean(family),
    queryFn: ({ signal }) => {
      if (activeTab === "daily") return api.getDailyActivityLeaderboard(page, pageSize, filters, signal);
      if (activeTab === "leetcode") return api.getLeetCodeLeaderboard(page, pageSize, filters, signal);
      if (activeTab === "groups" && selectedGroupId) return api.getGroupLeaderboard(selectedGroupId, page, pageSize, metric, signal);
      return api.getLeaderboard(page, pageSize, filters, signal);
    },
    placeholderData: (previous, query) => query?.queryKey[1] === scope ? keepPreviousData(previous) : undefined,
  });
  const data = result.data?.data ?? [];
  const loading = result.isLoading;
  const error = result.isError ? "Failed to refresh leaderboard data. Please try again later." : null;

  const updateFilters = useCallback((key: BoardFilter, value: string) => {
    router.replace(leaderboardHref(new URLSearchParams(searchParams), { [key]: value }), { scroll: false });
  }, [router, searchParams]);

  useEffect(() => {
    if (activeTab !== "groups" || !userId) return;
    let cancelled = false;
    api.getUserGroups().then((res) => {
      if (cancelled) return;
      setGroups(res);
      setSelectedGroupId((current) => res.some((group) => group.id === current) ? current : res[0]?.id ?? null);
    }).catch((error) => console.error("Failed to fetch groups", error));
    return () => { cancelled = true; };
  }, [activeTab, userId]);

  const considerOvertake = useEffectEvent((message: MessageEvent<string>) => {
    const event = JSON.parse(message.data) as {
      userId: number;
      name: string | null;
      changes: Record<string, { before: number | null; after: number | null }>;
    };
    const change = boardKey ? event.changes[boardKey] : undefined;
    const mine = result.isPlaceholderData ? undefined : data.find((row) => row.user.id === userId);
    if (change && mine && userId !== event.userId && event.name &&
        change.before !== null && change.after !== null && change.before >= mine.rank && change.after < mine.rank) {
      info(`${event.name} just overtook you`);
    }
  });

  useEffect(() => {
    if (!family) return;
    const stream = openLeaderboardStream(new URLSearchParams({ family }));
    let refresh: ReturnType<typeof setTimeout> | undefined;
    function queueRefresh() {
      if (refresh) return;
      refresh = setTimeout(() => {
        refresh = undefined;
        void queryClient.invalidateQueries({ queryKey: ["leaderboard", scope] });
      }, 150);
    }
    stream.addEventListener("rank", (message: MessageEvent<string>) => {
      considerOvertake(message);
      queueRefresh();
    });
    for (const event of ["ready", "refresh", "reset"]) stream.addEventListener(event, queueRefresh);
    stream.addEventListener("end", () => {
      stream.close();
      queueRefresh();
    });
    return () => {
      clearTimeout(refresh);
      stream.close();
    };
  }, [family, queryClient, scope]);

  async function jumpToMyRank() {
    if (!userId) return;
    setJumping(true);
    try {
      const rank = activeTab === "groups" && selectedGroupId
        ? await api.getMyGroupRank(selectedGroupId, metric)
        : await api.getUserRank(userId, {
            ...filters,
            platform: activeTab === "leetcode" ? "leetcode" : filters.platform,
            board: activeTab === "daily" ? "streak" : "score",
          });
      if (rank.position) setPage(Math.ceil(rank.position / pageSize));
      else info("You do not have a rank on this leaderboard yet.");
    } catch (error) {
      info(error instanceof ApiError && error.status === 404
        ? "You do not have a rank on this leaderboard yet."
        : "Could not look up your rank. Try again.");
    } finally {
      setJumping(false);
    }
  }

  const handleNext = () => setPage((p) => p + 1);
  const handlePrev = () => setPage((p) => Math.max(1, p - 1));

  function handleTabChange(tab: BoardTab) {
    router.replace(leaderboardHref(new URLSearchParams(searchParams), { tab }), { scroll: false });
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="bg-danger-soft text-danger px-6 py-4 rounded-lg shadow-sm border border-red-100 max-w-md">
          <p className="font-semibold mb-1">Error Loading Data</p>
          <p className="text-sm">{error}</p>
          <button
            onClick={() => void result.refetch()}
            className="mt-4 text-xs font-semibold uppercase tracking-wide bg-surface border border-red-200 text-danger px-4 py-2 rounded hover:bg-danger-soft transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppBackground variant="app">
      <div className="relative z-10 min-h-dvh px-4 pt-12 pb-12 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Header Section */}
          <div className="flex flex-col items-center text-center space-y-4 pt-4">
            <motion.h1
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-5xl font-extrabold tracking-tight text-ink flex items-center gap-3"
            >
              <span className="text-indigo-500">🔥</span> Leaderboard
            </motion.h1>

            <motion.p
              key={activeTab}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-muted max-w-lg text-lg"
            >
              {activeTab === "leetcode"
                ? "Rankings based only on LeetCode performance."
                : activeTab === "daily"
                  ? "Users ranked by current daily streak."
                  : activeTab === "groups"
                    ? "Rankings within your private groups."
                    : "See who's currently topping the charts across all platforms."}
            </motion.p>

            {/* Glassy Animated Tabs */}
            <div className="flex p-1 bg-hover border border-line rounded-full relative mt-8 overflow-x-auto max-w-full">
              {(["global", "leetcode", "daily", "groups"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    onClick={() => handleTabChange(tab)}
                    className={`relative px-6 py-2.5 text-sm font-medium rounded-full transition-colors z-10 ${
                      activeTab === tab
                        ? "text-ink"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {activeTab === tab && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute inset-0 bg-surface/80 shadow-sm border border-line/50 rounded-full"
                        transition={{
                          type: "spring",
                          bounce: 0.2,
                          duration: 0.6,
                        }}
                        style={{ zIndex: -1 }}
                      />
                    )}
                    <span className="relative z-10 capitalize">
                      {tab === "daily" ? "Daily Activity" : tab}
                    </span>
                  </button>
                ),
              )}
            </div>

            {/* Filters */}
            {activeTab !== "groups" && (
              <div className="flex flex-wrap items-center justify-center gap-4 mt-6">
                <FilterDropdown
                  label="Batch"
                  options={BATCH_OPTIONS}
                  value={filters.batch}
                  onChange={(val) => updateFilters("batch", val)}
                />
                <FilterDropdown
                  label="Branch"
                  options={BRANCH_OPTIONS}
                  value={filters.branch}
                  onChange={(val) => updateFilters("branch", val)}
                />
                {activeTab !== "leetcode" && (
                  <FilterDropdown
                    label="Platform"
                    options={PLATFORM_OPTIONS}
                    value={filters.platform}
                    onChange={(val) => updateFilters("platform", val)}
                  />
                )}
              </div>
            )}

            {/* Group Selector & Actions */}
            {activeTab === "groups" && (
              <div className="flex flex-col items-center gap-6 mt-6 w-full max-w-md mx-auto">
                {groups.length > 0 ? (
                  <div className="relative w-full z-20">
                    <GroupSelector
                      groups={groups}
                      selectedId={selectedGroupId}
                      onSelect={(id) => {
                        setSelectedGroupId(id);
                        setPage(1);
                      }}
                    />
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="bg-accent-soft rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
                      <Users className="w-8 h-8 text-indigo-500" />
                    </div>
                    <h3 className="text-lg font-semibold text-ink">
                      No Groups Yet
                    </h3>
                    <p className="text-muted max-w-xs mx-auto mt-1 mb-6">
                      Join a group to compete with friends or create your own
                      private leaderboard.
                    </p>
                  </div>
                )}

                {user ? (
                  <Button onClick={() => setShowGroupModal(true)}>
                    <Plus aria-hidden />
                    {groups.length > 0 ? "New / Join Group" : "Create or Join Group"}
                  </Button>
                ) : <Link href="/login" className={buttonVariants()}>Sign in to join a group</Link>}
              </div>
            )}
          </div>

          {/* Group Details View */}
          {activeTab === "groups" && selectedGroupId && (
            <div className="max-w-4xl mx-auto">
              {groups.find((g) => g.id === selectedGroupId) && (
                <GroupDetails
                  group={groups.find((g) => g.id === selectedGroupId)!}
                  onLeave={() => {
                    const updatedGroups = groups.filter(
                      (g) => g.id !== selectedGroupId,
                    );
                    setGroups(updatedGroups);
                    setPage(1);
                    setSelectedGroupId(
                      updatedGroups.length > 0 ? updatedGroups[0].id : null,
                    );
                  }}
                />
              )}

              {/* Metric Selector - Bento Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
                {([
                  { id: "score", label: "Global Score" },
                  { id: "activity_today", label: "Activity (Today)" },
                  { id: "activity_7d", label: "Activity (7d)" },
                  { id: "leetcode_streak", label: "Streak" },
                  { id: "total_solved", label: "Total Solved" },
                  { id: "contest_rating", label: "Rating" },
                ] satisfies { id: GroupMetric; label: string }[]).map((m) => {
                  const isActive = metric === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => { setMetric(m.id); setPage(1); }}
                      className={`relative flex items-center justify-center px-4 py-4 rounded-2xl text-sm font-bold transition-all duration-300 outline-none group overflow-hidden ${
                        isActive
                          ? "text-accent shadow-lg shadow-indigo-500/10 scale-[1.02] ring-1 ring-indigo-500/20"
                          : "text-muted hover:text-ink hover:bg-surface/40"
                      }`}
                    >
                      {isActive ? (
                        <motion.div
                          layoutId="activeMetric"
                          className="absolute inset-0 bg-surface/80 backdrop-blur-xl rounded-2xl"
                          transition={{
                            type: "spring",
                            bounce: 0.2,
                            duration: 0.6,
                          }}
                          style={{ zIndex: 0 }}
                        />
                      ) : (
                        <div className="absolute inset-0 bg-surface border border-line rounded-2xl transition-colors group-hover:bg-surface/40" />
                      )}

                      <span className="relative z-10 flex items-center gap-2">
                        {m.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-12 bg-surface/50 rounded-lg w-full animate-pulse" />
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full bg-surface/40" />
              ))}
            </div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-4"
            >
              {(activeTab !== "groups" ||
                (activeTab === "groups" && selectedGroupId)) && (
                <>
                  <LeaderboardTable
                    rows={data}
                    viewerId={userId}
                    key={scope}
                    type={
                      activeTab === "groups"
                        ? metric
                        : activeTab === "daily"
                          ? "streak"
                          : "score"
                    }
                    headerLabel={
                      activeTab === "leetcode"
                        ? "LeetCode Rating"
                        : filters.platform === "LeetCode"
                          ? "LeetCode Rating"
                          : filters.platform === "Codeforces"
                            ? "Codeforces Rating"
                            : filters.platform === "CodeChef"
                              ? "CodeChef Rating"
                              : undefined
                    }
                  />

                  {userId && (
                    <button
                      type="button"
                      onClick={() => void jumpToMyRank()}
                      disabled={jumping}
                      className="rounded-xl border border-indigo-200 bg-surface px-4 py-2 text-sm font-semibold text-accent disabled:opacity-50"
                    >
                      {jumping ? "Finding your rank…" : "Jump to my rank"}
                    </button>
                  )}
                  <div className="flex items-center justify-between pt-4 border-t border-line/50">
                    <button
                      onClick={handlePrev}
                      disabled={page === 1}
                      className="px-4 py-2 text-sm font-medium text-ink bg-surface/50 border border-line/60 rounded-xl hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                    >
                      &larr; Previous
                    </button>
                    <span className="text-sm text-muted">
                      Page{" "}
                      <span className="font-medium text-ink">{page}</span>
                    </span>
                    <button
                      onClick={handleNext}
                      disabled={result.isPlaceholderData || !result.data?.nextCursor}
                      className="px-4 py-2 text-sm font-medium text-ink bg-surface/50 border border-line/60 rounded-xl hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                    >
                      Next &rarr;
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </div>

        <AnimatePresence>
          {showGroupModal && (
            <GroupManagementModal
              onClose={() => setShowGroupModal(false)}
              onGroupJoined={() => {
                api.getUserGroups().then((res) => {
                  setGroups(res);
                  setPage(1);
                  if (res.length > 0) {
                    setSelectedGroupId(res[res.length - 1].id);
                  }
                });
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </AppBackground>
  );
}

const FilterDropdown = memo(function FilterDropdown({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={`${label}: ${value}`} className={value === "All" ? "bg-surface" : "bg-accent-soft text-accent"}>
        <span>{label}: {value}</span>
      </SelectTrigger>
      <SelectContent className="max-h-[min(20rem,70dvh)]">
        <SelectGroup>{options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectGroup>
      </SelectContent>
    </Select>
  );
});

const GroupSelector = memo(function GroupSelector({
  groups,
  selectedId,
  onSelect,
}: {
  groups: Group[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <Select value={selectedId === null ? "" : String(selectedId)} onValueChange={(value) => onSelect(Number(value))}>
      <SelectTrigger aria-label="Select group" className="w-full bg-surface">
        <SelectValue placeholder="Select group" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>{groups.map(({ id, name }) => (
          <SelectItem key={id} value={String(id)}>{name}</SelectItem>
        ))}</SelectGroup>
      </SelectContent>
    </Select>
  );
});
