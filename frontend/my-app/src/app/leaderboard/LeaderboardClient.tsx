"use client";

import { useEffect, useEffectEvent, useState, useRef, memo, useCallback, type FocusEvent } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, openLeaderboardStream, type GroupMetric, type Group } from "@/services/api";
import LeaderboardTable, { BoardSkeleton, LeaderboardPodium } from "@/components/LeaderboardTable";
import dynamic from "next/dynamic";

import { ArrowDownToLine, ArrowLeft, ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PillTabs } from "@/components/marketing/landing/pill-tabs";
import { motion, useReducedMotion } from "framer-motion";
import { clearGroupInvite, rememberGroupInvite } from "@/utils/groupInvite";
import { platformName } from "@/utils/platforms";
import { cn } from "@/utils/cn";
import type { BoardMetric, RankChange } from "@/components/LeaderboardRow";

import {
  BOARD_FILTER_OPTIONS, leaderboardHref, readBoardFilters, readBoardTab, type BoardFilter, type BoardTab,
} from "@/utils/leaderboardFilters";

const GroupManagementModal = dynamic(() => import("@/components/GroupManagementModal"));
const GroupDetails = dynamic(() => import("@/components/GroupDetails"));
const boards: Record<BoardTab, string> = { global: "Global", leetcode: "LeetCode", daily: "Daily activity", groups: "Groups" };
const groupMetrics: Record<GroupMetric, string> = {
  score: "Global score", activity_today: "Activity (today)", activity_7d: "Activity (7 days)",
  leetcode_streak: "Streak", total_solved: "Total solved", contest_rating: "Rating",
};

type RankingPage = Awaited<ReturnType<typeof api.getGroupLeaderboard>> & {
  changes?: Map<number, RankChange>;
};

const { batch: BATCH_OPTIONS, branch: BRANCH_OPTIONS, platform: PLATFORM_OPTIONS } = BOARD_FILTER_OPTIONS;

export default function LeaderboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();

  const activeTab = readBoardTab(searchParams);

  const [preferredGroupId, setPreferredGroupId] = useState<number | null>(null);
  const [metric, setMetric] = useState<GroupMetric>("score");

  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const { info } = useToast();
  const queryClient = useQueryClient();
  const groupsKey = ["my-groups", userId];
  const groupList = useQuery({
    queryKey: groupsKey,
    enabled: activeTab === "groups" && !!userId,
    queryFn: () => api.getUserGroups(),
  });
  const groups = groupList.data ?? [];
  const selectedGroup = groups.find(({ id }) => id === preferredGroupId) ?? groups[0];
  const selectedGroupId = selectedGroup?.id;
  const invite = searchParams.get("invite")?.trim().slice(0, 50) || null;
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
  const [jumpTarget, setJumpTarget] = useState<{ scope: string; page: number }>();
  const handledJump = useRef<typeof jumpTarget>(undefined);
  const [rankChanges, setRankChanges] = useState<{ scope: string; changes: Map<number, RankChange> }>();
  const groupButton = useRef<HTMLButtonElement>(null);
  const rankActions = useRef<HTMLDivElement>(null);
  const pageSize = 20;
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
  const currentScope = useRef(scope);
  useEffect(() => { currentScope.current = scope; }, [scope]);

  const rankingKey = ["leaderboard", scope, page];
  const result = useQuery<RankingPage>({
    queryKey: rankingKey,
    enabled: Boolean(family),
    queryFn: async ({ signal }) => {
      if (activeTab === "daily") return api.getDailyActivityLeaderboard(page, pageSize, filters, signal);
      if (activeTab === "leetcode") return api.getLeetCodeLeaderboard(page, pageSize, filters, signal);
      if (activeTab === "groups" && selectedGroupId) {
        // Private streams expose refresh notices. Compare two reads of this same group, metric, and page.
        const next = await api.getGroupLeaderboard(selectedGroupId, page, pageSize, metric, signal);
        const previous = queryClient.getQueryData<RankingPage>(rankingKey);
        const oldRanks = new Map(previous?.data.map(({ user, rank }) => [user.id, rank]));
        const changes = new Map<number, RankChange>();
        for (const { user, rank } of next.data) {
          const before = oldRanks.get(user.id);
          const last = previous?.changes?.get(user.id);
          if (before !== undefined && before !== rank) changes.set(user.id, { before, after: rank });
          else if (last?.after === rank) changes.set(user.id, last);
        }
        return { ...next, changes };
      }
      return api.getLeaderboard(page, pageSize, filters, signal);
    },
    placeholderData: (previous, query) => query?.queryKey[1] === scope ? keepPreviousData(previous) : undefined,
  });
  const data = result.data?.data ?? [];
  const loading = result.isLoading;
  const error = result.isError ? "Couldn’t load this leaderboard." : null;
  const metricType: BoardMetric = activeTab === "groups" ? metric : activeTab === "daily" ? "streak" : "score";
  const boardPlatform = activeTab === "leetcode" ? "leetcode" : platform === "all" || activeTab === "groups" ? undefined : platform;
  const valueLabel = activeTab === "groups" ? groupMetrics[metric]
    : activeTab === "daily" ? "Streak"
      : boardPlatform ? `${platformName(boardPlatform)} rating` : "Score";
  const displayedChanges = result.isPlaceholderData ? undefined
    : activeTab === "groups" ? result.data?.changes
      : rankChanges?.scope === scope ? rankChanges.changes : undefined;
  const myRow = !result.isPlaceholderData ? data.find((row) => row.user.id === userId) : undefined;

  const updateFilters = useCallback((key: BoardFilter, value: string) => {
    router.replace(leaderboardHref(new URLSearchParams(searchParams), { [key]: value }), { scroll: false });
  }, [router, searchParams]);

  const considerOvertake = useEffectEvent((message: MessageEvent<string>) => {
    const event = JSON.parse(message.data) as {
      userId: number;
      name: string | null;
      changes: Record<string, { before: number | null; after: number | null }>;
    };
    const change = boardKey ? event.changes[boardKey] : undefined;
    const mine = myRow;
    if (change && change.before !== null && change.after !== null) {
      const movement = { before: change.before, after: change.after };
      setRankChanges((previous) => {
        const changes = new Map(previous?.scope === scope ? previous.changes : undefined);
        changes.delete(event.userId);
        changes.set(event.userId, movement);
        if (changes.size > 100) {
          const oldest = changes.keys().next().value;
          if (oldest !== undefined) changes.delete(oldest);
        }
        return { scope, changes };
      });
    }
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
    for (const event of ["ready", "refresh"]) stream.addEventListener(event, queueRefresh);
    stream.addEventListener("reset", () => {
      setRankChanges(undefined);
      queueRefresh();
    });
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
      if (currentScope.current !== scope) return;
      if (rank.position) {
        const target = Math.ceil(rank.position / pageSize);
        setJumpTarget({ scope, page: target });
        setPage(target);
      } else info("You do not have a rank on this leaderboard yet.");
    } catch (error) {
      if (currentScope.current !== scope) return;
      info(error instanceof ApiError && error.status === 404
        ? "You do not have a rank on this leaderboard yet."
        : "Could not look up your rank. Try again.");
    } finally {
      setJumping(false);
    }
  }

  useEffect(() => {
    if (handledJump.current === jumpTarget || jumpTarget?.scope !== scope || jumpTarget.page !== page || result.isPlaceholderData || result.isFetching || !myRow) return;
    const link = document.getElementById(`board-coder-${myRow.user.id}`);
    if (!link) return;
    handledJump.current = jumpTarget;
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: "center" });
  }, [jumpTarget, scope, page, result.isPlaceholderData, result.isFetching, myRow]);

  function keepRankFocusVisible(event: FocusEvent<HTMLElement>) {
    const link = event.target;
    if (!(link instanceof HTMLAnchorElement) || !link.id.startsWith("board-coder-")) return;
    const bounds = link.getBoundingClientRect();
    const headerBottom = document.querySelector("body > header")?.getBoundingClientRect().bottom ?? 0;
    const actionsTop = rankActions.current?.getBoundingClientRect().top ?? window.innerHeight;
    if (bounds.top < headerBottom + 6 || bounds.bottom > Math.min(actionsTop, window.innerHeight) - 6) {
      link.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    }
  }

  function changePage(value: number) {
    setJumpTarget(undefined);
    setPage(value);
  }

  function closeGroupModal() {
    setShowGroupModal(false);
    if (!invite) return;
    clearGroupInvite(invite);
    const params = new URLSearchParams(searchParams);
    params.delete("invite");
    router.replace(leaderboardHref(params, { tab: "groups" }), { scroll: false });
  }

  const hasBoard = activeTab !== "groups" || !!selectedGroup;
  const description = activeTab === "groups" ? "Compare progress with your private study groups."
    : activeTab === "daily" ? "See who has kept up their daily coding streak."
      : "Compare verified coding performance across platforms.";

  return (
    <div className="px-4 pb-12 pt-7 sm:px-6 sm:pt-10">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5">
        <header>
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">Leaderboard</h1>
          <p className="mt-2 text-base text-muted">{description}</p>
        </header>

        <PillTabs tone="dark" label="Leaderboard type" value={activeTab}
          items={Object.entries(boards).map(([value, label]) => ({ value: value as BoardTab, label }))}
          className="max-w-full overflow-x-auto [scrollbar-width:none]"
          onValueChange={(value) => {
            const params = new URLSearchParams(searchParams);
            if (value !== "groups") params.delete("invite");
            router.replace(leaderboardHref(params, { tab: value }), { scroll: false });
          }} />

        <motion.div key={activeTab} role="tabpanel" aria-label={boards[activeTab]} className="grid min-w-0 gap-5"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            {activeTab !== "groups" ? (
              <div role="group" aria-label="Leaderboard filters" className="flex flex-wrap gap-2">
                <FilterDropdown label="Batch" options={BATCH_OPTIONS} value={filters.batch} onChange={(value) => updateFilters("batch", value)} />
                <FilterDropdown label="Branch" options={BRANCH_OPTIONS} value={filters.branch} onChange={(value) => updateFilters("branch", value)} />
                {activeTab !== "leetcode" && <FilterDropdown label="Platform" options={PLATFORM_OPTIONS} value={filters.platform} onChange={(value) => updateFilters("platform", value)} />}
              </div>
            ) : (
              <>
                {authLoading || (userId && groupList.isLoading) ? <BoardSkeleton />
                  : groupList.isError ? (
                    <div role="alert" className="flex flex-wrap items-center gap-3 solar-panel p-4 text-sm text-danger">
                      Couldn’t load your groups. <Button variant="outline" onClick={() => void groupList.refetch()}>Retry</Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {selectedGroup ? (
                        <GroupSelector groups={groups} selectedId={selectedGroup.id} onSelect={(id) => {
                          setPreferredGroupId(id);
                          changePage(1);
                        }} />
                      ) : (
                        <Empty className="w-full solar-inset">
                          <EmptyHeader>
                            <EmptyTitle>{invite ? "You have a group invite" : user ? "No groups yet" : "Private group rankings"}</EmptyTitle>
                            <EmptyDescription>{invite ? "Sign in or confirm the invite to join this study group." : "Join with an invite code or create a group for your study circle."}</EmptyDescription>
                          </EmptyHeader>
                          <EmptyContent>
                            {user ? <Button ref={groupButton} onClick={() => setShowGroupModal(true)}><Plus /> Create or join a group</Button>
                              : <Button asChild><Link href="/login" onClick={() => { if (invite) rememberGroupInvite(invite); }}>Sign in to join a group</Link></Button>}
                          </EmptyContent>
                        </Empty>
                      )}
                      {user && selectedGroup && <Button variant="outline" ref={groupButton} onClick={() => setShowGroupModal(true)}><Plus /> Create or join a group</Button>}
                    </div>
                  )}
                {selectedGroup && (
                  <>
                    <GroupDetails key={selectedGroup.id} group={selectedGroup} viewerId={userId} onRestoreFocus={() => groupButton.current?.focus()}
                      onLeave={() => {
                        queryClient.setQueryData<Group[]>(groupsKey, (current) => current?.filter(({ id }) => id !== selectedGroup.id));
                        setPreferredGroupId(null);
                        changePage(1);
                      }} />
                    <div role="group" aria-label="Group ranking metric" className="flex flex-wrap gap-2">
                      {Object.entries(groupMetrics).map(([id, label]) => (
                        <Button key={id} size="sm" variant="outline" aria-pressed={id === metric}
                          className={cn("rounded-full", id === metric && "border-accent bg-accent-soft text-accent hover:bg-accent-soft")}
                          onClick={() => { setMetric(id as GroupMetric); changePage(1); }}>{label}</Button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {hasBoard && (
              <section aria-label="Rankings" onFocusCapture={keepRankFocusVisible} aria-busy={loading || result.isPlaceholderData} className="grid min-w-0 gap-5">
                {error ? (
                  <div role="alert" className="flex flex-wrap items-center gap-3 solar-panel p-4 text-sm text-danger">
                    {error} <Button variant="outline" onClick={() => void result.refetch()}>Retry</Button>
                  </div>
                ) : loading ? <BoardSkeleton /> : (
                  <>
                    {page === 1 && !result.isPlaceholderData && <LeaderboardPodium rows={data} metric={metricType} label={valueLabel} />}
                    <LeaderboardTable rows={data} metric={metricType} label={valueLabel}
                      viewerId={userId} platform={boardPlatform}
                      changes={displayedChanges} />
                    <nav aria-label="Leaderboard pages" className="flex items-center justify-between gap-2">
                      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => changePage(page - 1)}><ArrowLeft /> Previous</Button>
                      <span className="text-sm tabular-nums text-muted">Page {page}</span>
                      <Button variant="outline" size="sm" disabled={result.isPlaceholderData || !result.data?.nextCursor} onClick={() => changePage(page + 1)}>Next <ArrowRight /></Button>
                    </nav>
                  </>
                )}
                {userId && <div ref={rankActions} className="sticky bottom-0 z-20 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-t-panel solar-inset px-3 py-2.5 sm:bottom-2 sm:rounded-panel sm:px-5">
                  <span className="text-sm text-muted">{myRow ? <><strong className="tabular-nums text-ink">#{myRow.rank}</strong> Your rank on this board</> : "Your position"}</span>
                  <Button size="sm" variant="outline" disabled={jumping || loading} onClick={() => void jumpToMyRank()}>
                    <ArrowDownToLine /> {jumping ? "Finding your rank…" : "Jump to my rank"}
                  </Button>
                </div>}
              </section>
            )}
        </motion.div>
      </div>

      {userId && activeTab === "groups" && (showGroupModal || invite) && (
        <GroupManagementModal key={invite ?? "manual"} invite={invite} onClose={closeGroupModal}
          onRestoreFocus={() => groupButton.current?.focus()}
          onGroupJoined={(group) => {
            queryClient.setQueryData<Group[]>(groupsKey, (current) => [...(current ?? []).filter(({ id }) => id !== group.id), group]);
            setPreferredGroupId(group.id);
            changePage(1);
            void queryClient.invalidateQueries({ queryKey: groupsKey });
          }} />
      )}
    </div>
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
      <SelectTrigger aria-label={`${label}: ${value}`} className={cn("rounded-full border border-control-line", value === "All" ? "bg-surface" : "border-accent bg-accent-soft text-accent")}>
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
      <SelectTrigger aria-label="Select group" className="w-full min-w-44 max-w-full bg-surface sm:w-60">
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
