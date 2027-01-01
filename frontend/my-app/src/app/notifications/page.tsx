"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import LeaderboardQueryProvider from "@/app/leaderboard/LeaderboardQueryProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardSkeleton, RowsSkeleton } from "@/components/skeletons";
import { useAuth } from "@/hooks/useAuth";
import { api, ApiError, type NotificationPreferences, type NotificationType } from "@/services/api";
import { platformName, platforms } from "@/utils/platforms";

const reminderChoices = [{ value: 10, label: "10 minutes" }, { value: 30, label: "30 minutes" }, { value: 60, label: "1 hour" }, { value: 180, label: "3 hours" }, { value: 1440, label: "1 day" }];
const typeLabels: Array<{ type: NotificationType; label: string }> = [
  { type: "contest.reminder", label: "Contest reminders" }, { type: "badge.awarded", label: "New badges" },
  { type: "rank.changed", label: "Leaderboard moves" }, { type: "contest.finished", label: "Rating changes after contests" },
];
const toTime = (minutes: number | null) => minutes === null ? "" : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const fromTime = (value: string) => { if (!value) return null; const [h, m] = value.split(":").map(Number); return h * 60 + m; };

function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

function Settings() {
  const query = useQuery({ queryKey: ["notification-prefs"], queryFn: ({ signal }) => api.getNotificationPreferences(signal), staleTime: Infinity });
  if (query.isPending) return <div role="status" aria-label="Loading notification settings"><CardSkeleton body="h-64" /></div>;
  if (query.isError) return <p role="alert" className="solar-panel p-5 text-sm text-danger">Couldn’t load your settings. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>;
  return <SettingsForm initial={query.data} />;
}

function SettingsForm({ initial }: { initial: NotificationPreferences }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<NotificationPreferences>(initial);
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: (data: NotificationPreferences) => api.saveNotificationPreferences(data),
    onSuccess: (data) => { client.setQueryData(["notification-prefs"], data); setMessage("Saved."); },
    onError: (error) => setMessage(error instanceof ApiError ? error.message : "Couldn’t save. Try again."),
  });
  const set = (patch: Partial<NotificationPreferences>) => { setMessage(""); setDraft({ ...draft, ...patch }); };
  const toggle = <T,>(list: T[], value: T) => list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(draft); };

  return (
    <form onSubmit={submit} className="solar-panel grid gap-5 p-5">
      <h2 className="text-xl font-bold text-ink">Settings</h2>
      <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink">Where to notify me</legend>
        <Check label="In the app" checked={draft.inApp} onChange={(inApp) => set({ inApp })} />
        <Check label="By email" checked={draft.email} onChange={(email) => set({ email })} />
        <p className="text-xs text-muted">Email is held during quiet hours and sent afterwards. Bursts of updates are rolled into one.</p>
      </fieldset>
      <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink">Weekly digest</legend>
        <Check label="Email me a summary every Monday" checked={draft.weeklyDigest} onChange={(weeklyDigest) => set({ weeklyDigest })} />
        <p className="text-xs text-muted">Problems solved compared with last week, your streak, rank movement, rating changes, upcoming contests and a topic to practise. Off by default. It is sent even if email notifications above are off, and waits for quiet hours to end.</p>
      </fieldset>
      <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink">What to tell me</legend>
        {typeLabels.map(({ type, label }) => <Check key={type} label={label} checked={draft.types[type] !== false} onChange={(on) => set({ types: { ...draft.types, [type]: on } })} />)}
      </fieldset>
      <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink">Contest reminders</legend>
        <p className="text-xs text-muted">You always get reminders for platforms you have verified. Follow others here.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">{platforms.map((p) => <Check key={p} label={`Follow ${platformName(p)}`} checked={draft.followedPlatforms.includes(p)} onChange={() => set({ followedPlatforms: toggle(draft.followedPlatforms, p) })} />)}</div>
        <p className="mt-1 text-xs font-medium text-muted">Remind me before the start</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">{reminderChoices.map(({ value, label }) => <Check key={value} label={label} checked={draft.reminderMinutes.includes(value)} onChange={() => set({ reminderMinutes: toggle(draft.reminderMinutes, value).sort((a, b) => a - b) })} />)}</div>
      </fieldset>
      <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink">Quiet hours (email only)</legend>
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1"><label htmlFor="quiet-start" className="text-xs font-medium text-muted">From</label><Input id="quiet-start" type="time" className="w-36" value={toTime(draft.quietStart)} onChange={(e) => set({ quietStart: fromTime(e.target.value) })} /></div>
          <div className="grid gap-1"><label htmlFor="quiet-end" className="text-xs font-medium text-muted">Until</label><Input id="quiet-end" type="time" className="w-36" value={toTime(draft.quietEnd)} onChange={(e) => set({ quietEnd: fromTime(e.target.value) })} /></div>
          <Button type="button" variant="ghost" size="sm" onClick={() => set({ quietStart: null, quietEnd: null })}>Clear</Button>
        </div>
        <p className="text-xs text-muted">Uses the time zone on your profile.</p>
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save settings"}</Button>
        <p role="status" className={message === "Saved." ? "text-sm text-muted" : "text-sm text-danger"}>{message}</p>
      </div>
    </form>
  );
}

function InboxLink({ url, children }: { url: string | null; children: ReactNode }) {
  const className = "block min-w-0 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-accent";
  return url ? <Link href={url} className={className}>{children}</Link> : <div className={className}>{children}</div>;
}

function Inbox() {
  const client = useQueryClient();
  const [extra, setExtra] = useState<Awaited<ReturnType<typeof api.getNotifications>>["notifications"]>([]);
  const [cursor, setCursor] = useState<number | null | undefined>(undefined);
  const first = useQuery({ queryKey: ["notifications"], queryFn: ({ signal }) => api.getNotifications({}, signal) });
  // New arrivals push older items down a page, so the same one can come back with "Load more".
  const items = [...new Map([...(first.data?.notifications ?? []), ...extra].map((item) => [item.id, item])).values()];
  const next = cursor === undefined ? first.data?.nextCursor ?? null : cursor;
  const readAll = useMutation({ mutationFn: () => api.markNotificationsRead({ all: true }), onSuccess: () => { setExtra([]); setCursor(undefined); void client.invalidateQueries({ queryKey: ["notifications"] }); } });
  const more = useMutation({ mutationFn: (after: number) => api.getNotifications({ cursor: after }), onSuccess: (page) => { setExtra((cur) => [...cur, ...page.notifications]); setCursor(page.nextCursor); } });
  return (
    <section aria-labelledby="inbox" className="solar-panel grid gap-3 p-5">
      <div className="flex items-center justify-between gap-3"><h2 id="inbox" className="text-xl font-bold text-ink">Inbox</h2>
        {(first.data?.unread ?? 0) > 0 && <Button variant="outline" size="sm" disabled={readAll.isPending} onClick={() => readAll.mutate()}>Mark all read</Button>}</div>
      {first.isPending ? <RowsSkeleton label="Loading notifications" /> : first.isError && !first.data ? <p role="alert" className="text-sm text-danger">Couldn’t load your notifications. <button className="underline" onClick={() => void first.refetch()}>Try again</button></p> : items.length === 0 ? <p className="text-sm text-muted">Nothing here yet.</p> : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">{items.map((item) => (
          <li key={item.id} className="min-w-0 rounded-2xl solar-inset p-3">
            <InboxLink url={item.url}>
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">{!item.readAt && <span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-solar-heat" />}{item.title}</p>
              <p className="text-xs text-muted">{item.body}</p>
              <p className="mt-0.5 text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</p>
            </InboxLink>
          </li>))}</ul>)}
      {(more.isError || readAll.isError) && <p role="alert" className="text-sm text-danger">That didn’t work. Try again.</p>}
      {next && <Button variant="outline" size="sm" className="justify-self-start" disabled={more.isPending} onClick={() => more.mutate(next)}>{more.isPending ? "Loading…" : "Load more"}</Button>}
    </section>
  );
}

export default function NotificationsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [user, loading, router]);
  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-3xl gap-5">
        <header><h1 className="text-4xl font-bold text-ink sm:text-5xl">Notifications</h1><p className="mt-1 text-muted">Badges, leaderboard moves, rating changes and contest reminders.</p></header>
        {user ? <LeaderboardQueryProvider><Inbox /><Settings /></LeaderboardQueryProvider> : <div role="status" aria-label="Loading notifications"><CardSkeleton body="h-48" /></div>}
      </div>
    </div>
  );
}
