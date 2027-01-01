"use client";

import { RowsSkeleton } from "@/components/skeletons";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { api, openVisibleStream, type NotificationItem } from "@/services/api";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";

/** Unread count arrives over server-sent events, with a slow poll as the fallback. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let closed = false;
    const poll = () => api.getNotifications({ limit: 1 }).then((data) => { if (!closed) setUnread(data.unread); }).catch(() => undefined);
    void poll();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void poll(); }, 60_000);
    const stop = openVisibleStream("/notifications/stream", {
      unread: (event) => setUnread(JSON.parse(event.data).unread),
    });
    return () => { closed = true; clearInterval(timer); stop(); };
  }, []);

  const load = useCallback(() => {
    api.getNotifications({ limit: 8 }).then((data) => { setFailed(false); setItems(data.notifications); setUnread(data.unread); }).catch(() => setFailed(true));
  }, []);
  const markAllRead = () => { api.markNotificationsRead({ all: true }).then((r) => { setUnread(r.unread); load(); }).catch(() => setFailed(true)); };
  useEffect(() => { if (open) load(); }, [open, load]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative">
          <Bell aria-hidden />
          {unread > 0 && <span aria-hidden className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-solar-heat px-1 text-[10px] font-bold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1.5rem)]">
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          {unread > 0 && <button className="text-xs font-semibold text-muted underline hover:text-ink" onClick={markAllRead}>Mark all read</button>}
        </div>
        <DropdownMenuSeparator />
        {failed ? <p role="alert" className="px-3 py-4 text-sm text-danger">Couldn’t update notifications. <button className="underline" onClick={load}>Try again</button></p>
          : items === null ? <RowsSkeleton label="Loading notifications" className="p-1" />
          : items.length === 0 ? <p className="px-3 py-4 text-sm text-muted">You’re all caught up.</p>
          : <ul className="max-h-80 overflow-y-auto">{items.map((item) => (
            <li key={item.id}>
              <Link href={item.url ?? "/notifications"} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-cream/70 focus-visible:outline-2 focus-visible:outline-accent">
                <span className="flex min-w-0 items-start gap-2">
                  {!item.readAt && <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-solar-heat" />}
                  <span className="min-w-0 [overflow-wrap:anywhere]"><span className="line-clamp-2 text-sm font-semibold text-ink">{item.title}</span><span className="line-clamp-3 text-xs text-muted">{item.body}</span></span>
                </span>
              </Link>
            </li>))}</ul>}
        <DropdownMenuSeparator />
        <Link href="/notifications" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold text-ink hover:bg-cream/70">All notifications and settings</Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
