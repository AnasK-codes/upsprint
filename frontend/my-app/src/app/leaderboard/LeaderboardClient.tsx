"use client";

import { useEffect, useEffectEvent, useState, useRef, memo, useCallback, type FocusEvent } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, openLeaderboardStream, type GroupMetric, type Group } from "@/services/api";
import Image from "next/image";
import LeaderboardTable, { BoardSkeleton, LeaderboardPodium } from "@/components/LeaderboardTable";
import dynamic from "next/dynamic";

import { ArrowDownToLine, ArrowLeft, ArrowRight, ChevronsLeft, Flame, Plus } from "lucide-react";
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
    let refresh: ReturnType<typeof setTimeout> | undefined;
    function queueRefresh() {
      if (refresh) return;
      refresh = setTimeout(() => {
        refresh = undefined;
        void queryClient.invalidateQueries({ queryKey: ["leaderboard", scope] });
      }, 150);
    }
    const stop = openLeaderboardStream(new URLSearchParams({ family }), {
      rank: (message) => {
        considerOvertake(message);
        queueRefresh();
      },
      ready: () => {
        // A board fetched in the last few seconds is current. After a reconnect it may not be.
        const loaded = Math.max(0, ...queryClient.getQueryCache().findAll({ queryKey: ["leaderboard", scope] }).map(({ state }) => state.dataUpdatedAt));
        if (loaded && Date.now() - loaded > 5_000) queueRefresh();
      },
      refresh: queueRefresh,
      reset: () => {
        setRankChanges(undefined);
        queueRefresh();
      },
      end: queueRefresh,
    });
    return () => {
      clearTimeout(refresh);
      stop();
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
      <div className="premium-surface relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
        {activeTab !== "groups" && (
          <div aria-hidden className="rise pointer-events-none absolute top-0 right-0 hidden w-60 md:block lg:w-[31rem] [--d:0.15s]">
            <span className="absolute inset-6 rounded-full bg-[radial-gradient(circle,rgb(255_236_170/90%),transparent_68%)]" />
            <Image src="/trophy-bolt.webp" alt="" width={1100} height={642} priority sizes="(min-width: 1024px) 496px, (min-width: 768px) 240px, 1px" className="relative h-auto w-full drop-shadow-[0_24px_24px_rgb(120_53_15/45%)]" />
          </div>
        )}
        <header className="relative max-md:pr-24">
          <Image src="/trophy-bolt.webp" alt="" width={1100} height={642} sizes="(min-width: 768px) 1px, 176px" className="rise pointer-events-none absolute top-1/2 -right-2 w-28 -translate-y-1/2 drop-shadow-[0_10px_10px_rgb(120_53_15/45%)] min-[420px]:w-44 md:hidden [--d:0.15s]" />
          <p className="rise mb-3 inline-flex items-center gap-2 rounded-full border border-white/80 bg-cream-high/80 px-3 py-1 text-xs font-bold tracking-wider text-muted uppercase shadow-sm">
            <span aria-hidden className="size-2 rounded-full bg-success" />Verified rankings
          </p>
          <h1 className="rise text-[2rem] min-[420px]:text-[2.5rem] leading-none font-extrabold tracking-tight text-ink [--d:0.05s] sm:text-6xl">Leaderboard</h1>
          <p className="rise mt-3 text-base text-ink/80 [--d:0.1s] sm:text-lg">{description}</p>
        </header>

        <PillTabs tone="dark" jelly label="Leaderboard type" value={activeTab}
          items={Object.entries(boards).map(([value, label]) => ({ value: value as BoardTab, label }))}
          className="rise [--d:0.15s] relative max-w-full justify-self-start overflow-x-auto [scrollbar-width:none] max-[399px]:grid max-[399px]:w-full max-[399px]:grid-cols-2 max-[399px]:rounded-3xl"
          onValueChange={(value) => {
            const params = new URLSearchParams(searchParams);
            if (value !== "groups") params.delete("invite");
            router.replace(leaderboardHref(params, { tab: value }), { scroll: false });
          }} />

        <motion.div key={activeTab} role="tabpanel" aria-label={boards[activeTab]} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            {activeTab !== "groups" ? (
              <div role="group" aria-label="Leaderboard filters" className="rise relative flex flex-wrap gap-2 [--d:0.2s] md:max-w-[34rem] md:pb-6">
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
              <section aria-label="Rankings" onFocusCapture={keepRankFocusVisible} aria-busy={loading || result.isPlaceholderData} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
                {error ? (
                  <div role="alert" className="flex flex-wrap items-center gap-3 solar-panel p-4 text-sm text-danger">
                    {error} <Button variant="outline" onClick={() => void result.refetch()}>Retry</Button>
                  </div>
                ) : loading ? <BoardSkeleton /> : (
                  <>
                    {page === 1 && !result.isPlaceholderData && <LeaderboardPodium rows={data} metric={metricType} label={valueLabel}
                      action={(activeTab === "global" || activeTab === "leetcode") && (
                        <Link href={leaderboardHref(new URLSearchParams(searchParams), { tab: "daily" })} scroll={false}
                          className="solar-panel inline-flex min-h-10 items-center gap-2 !rounded-full px-4 text-sm font-semibold text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
                          <Flame aria-hidden className="size-4 fill-[#f9a825] text-[#e2561b]" />Current Streak Leaders<ArrowRight aria-hidden className="size-4" />
                        </Link>
                      )} />}
                    <LeaderboardTable rows={data} metric={metricType} label={valueLabel} viewerId={userId} changes={displayedChanges}
                      footer={<div ref={rankActions} className={"flex min-w-0 flex-wrap items-center justify-between gap-3 px-3 py-3 max-sm:rounded-panel max-sm:solar-panel sm:border-t sm:border-line sm:bg-[#fff1d8] sm:px-5"}>
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                          {userId && <>
                            <span title="Your rank on this board" className="inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-accent px-2.5 font-display text-sm font-extrabold tabular-nums text-on-accent">{myRow ? `#${myRow.rank}` : "—"}</span>
                            <Button size="sm" variant="outline" className="rounded-full" disabled={jumping} onClick={() => void jumpToMyRank()}>
                              <ArrowDownToLine /> <span className="max-sm:sr-only">{jumping ? "Finding your rank…" : "Jump to my rank"}</span>
                            </Button>
                          </>}
                          {data.length > 0 && <p className="text-sm text-muted max-sm:hidden">Ranks <strong className="font-bold tabular-nums text-ink">{(page - 1) * pageSize + 1}–{(page - 1) * pageSize + data.length}</strong></p>}
                        </div>
                        <Pager page={page} hasNext={!result.isPlaceholderData && !!result.data?.nextCursor} onChange={changePage} />
                      </div>} />
                  </>
                )}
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
      <SelectTrigger aria-label="Select group" className="w-full min-w-0 max-w-full bg-surface sm:w-72 *:data-[slot=select-value]:block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate">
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

const MAX_PAGE = 100_000;

/** Page dock: step back or forward, or type a page number. The API doesn't report a page count. */
function Pager({ page, hasNext, onChange }: { page: number; hasNext: boolean; onChange: (page: number) => void }) {
  const round = "grid size-9 shrink-0 place-items-center rounded-full text-on-accent transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#ffd45a] disabled:pointer-events-none disabled:opacity-35";
  return (
    <nav aria-label="Leaderboard pages" className="ml-auto flex items-center gap-1 rounded-full bg-accent p-1.5 shadow-[0_10px_22px_-10px_rgb(55_14_19/70%)] max-sm:mr-auto">
      <button type="button" className={cn(round, "max-sm:hidden")} aria-label="First page" disabled={page === 1} onClick={() => onChange(1)}><ChevronsLeft size={18} aria-hidden /></button>
      <button type="button" className={round} aria-label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)}><ArrowLeft size={18} aria-hidden /></button>
      <form className="flex items-center gap-2 px-1 text-sm font-semibold text-on-accent" onSubmit={(event) => {
        event.preventDefault();
        const next = Math.trunc(Number(new FormData(event.currentTarget).get("page")));
        if (next >= 1 && next <= MAX_PAGE && next !== page) onChange(next);
      }}>
        <label htmlFor="board-page" className="max-sm:sr-only">Page</label>
        <input key={page} id="board-page" name="page" type="number" inputMode="numeric" min={1} max={MAX_PAGE} defaultValue={page} enterKeyHint="go"
          title="Type a page number and press Enter" onFocus={(event) => event.currentTarget.select()}
          className="h-9 w-14 rounded-full bg-white text-center font-display text-base font-extrabold tabular-nums text-ink [appearance:textfield] focus-visible:outline-2 focus-visible:outline-[#ffd45a] [&::-webkit-inner-spin-button]:appearance-none" />
      </form>
      <button type="button" disabled={!hasNext} onClick={() => onChange(page + 1)}
        className="flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ffd45a] to-[#f9a825] px-4 text-sm font-bold text-ink transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd45a] disabled:pointer-events-none disabled:opacity-40">
        <span className="max-sm:sr-only">Next</span> <ArrowRight size={16} aria-hidden />
      </button>
    </nav>
  );
}
