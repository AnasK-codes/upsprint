"use client";

import { Command } from "cmdk";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { api, type PublicCoder } from "@/services/api";
import { BOARD_FILTER_OPTIONS, leaderboardHref, readBoardTab, type BoardFilter } from "@/utils/leaderboardFilters";
import { platformName } from "@/utils/platforms";
import { Button } from "./ui/button";
import { DialogClose } from "./ui/dialog";

const itemClass = "flex cursor-default items-center justify-between gap-3 rounded-control px-3 py-2 text-sm text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent";

export function CommandResults({ signedIn, close }: { signedIn: boolean; close: () => void }) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ query: string; rows: PublicCoder[]; failed?: boolean }>();
  const pathname = usePathname();
  const router = useRouter();
  const query = input.trim();
  const canSearch = query.replace(/^@/, "").trim().length >= 2;
  const activeResult = result?.query === query ? result : undefined;

  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api.searchPublicCoders(query, controller.signal)
        .then((rows) => setResult({ query, rows }))
        .catch(() => {
          if (!controller.signal.aborted) setResult({ query, rows: [], failed: true });
        });
    }, 240);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [canSearch, query]);

  function go(href: string) {
    close();
    router.push(href);
  }

  const pages = [
    { title: "Home", href: "/" },
    { title: "Leaderboard", href: "/leaderboard" },
    { title: "Contest calendar", href: "/contests" },
    { title: "Activity leaderboard", href: "/leaderboard?tab=daily" },
    ...(signedIn ? [
      { title: "Dashboard", href: "/dashboard" }, { title: "My profile", href: "/profile" }, { title: "My groups", href: "/leaderboard?tab=groups" },
    ] : [
      { title: "Sign in", href: "/login" }, { title: "Create account", href: "/signup" },
    ]),
  ].filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));

  const filters = (Object.keys(BOARD_FILTER_OPTIONS) as BoardFilter[]).flatMap((key) =>
    BOARD_FILTER_OPTIONS[key].filter((value) => value !== "All")
      .map((value) => ({ key, value, title: `${key[0].toUpperCase()}${key.slice(1)}: ${value}` })),
  ).filter(({ title }) => query ? title.toLowerCase().includes(query.toLowerCase()) : title.startsWith("Platform"));

  function applyFilter(key: BoardFilter, value: string) {
    const params = new URLSearchParams(pathname === "/leaderboard" ? window.location.search : "");
    const tab = readBoardTab(params);
    go(leaderboardHref(params, {
      [key]: value,
      tab: tab === "groups" || (tab === "leetcode" && key === "platform") ? "global" : tab,
    }));
  }

  return (
    <Command shouldFilter={false} label="Search UpSprint" loop className="min-w-0">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <Command.Input autoFocus value={input} onValueChange={setInput}
          placeholder="Search pages, filters, or coders…" maxLength={80}
          className="h-14 w-full min-w-0 bg-transparent text-base text-ink outline-none placeholder:text-muted" />
        <DialogClose asChild>
          <Button variant="ghost" size="icon" aria-label="Close command menu"><X aria-hidden /></Button>
        </DialogClose>
      </div>
      <Command.List className="max-h-[min(26rem,65dvh)] overflow-y-auto p-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-label [&_[cmdk-group-heading]]:text-muted">
        {pages.length > 0 && (
          <Command.Group heading="Pages">
            {pages.map(({ href, title }) => (
              <Command.Item key={href} value={`page-${href}`} onSelect={() => go(href)} className={itemClass}>{title}</Command.Item>
            ))}
          </Command.Group>
        )}
        {filters.length > 0 && (
          <Command.Group heading="Leaderboard filters">
            {filters.map(({ key, value, title }) => (
              <Command.Item key={title} value={title} onSelect={() => applyFilter(key, value)} className={itemClass}>{title}</Command.Item>
            ))}
          </Command.Group>
        )}
        {Boolean(activeResult?.rows.length) && (
          <Command.Group heading="Coders">
            {activeResult?.rows.map(({ id, name, handle, platform }) => (
              <Command.Item key={id} value={`coder-${id}`} onSelect={() => go(`/user/${id}`)} className={itemClass}>
                <span className="truncate">{name || (handle ? `@${handle}` : "Anonymous")}</span>
                {handle && name && <span className="truncate text-right text-xs text-muted">@{handle}{platform && ` · ${platformName(platform)}`}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {canSearch && (!activeResult || activeResult.failed || activeResult.rows.length === 0) && (
          <div role="status" className="px-3 py-3 text-sm text-muted">
            {!activeResult ? "Searching coders…" : activeResult.failed ? "Coder search is unavailable. Try again shortly." : "No matching coders."}
          </div>
        )}
        {!canSearch && query && !pages.length && !filters.length && (
          <div role="status" className="px-3 py-3 text-sm text-muted">Enter at least two characters to find a coder.</div>
        )}
      </Command.List>
    </Command>
  );
}
