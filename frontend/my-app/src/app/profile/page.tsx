"use client";

import { useEffect, useEffectEvent, useState, useCallback, useRef, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Zap } from "lucide-react";
import { api, ApiError, openLeaderboardStream, type Activity, type LinkedAccount, type UserProfile } from "@/services/api";
import { needsOnboarding } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProfileSkeleton } from "@/components/skeletons";
import { BentoGrid, BentoGridItem } from "@/components/ui/bento-grid";
import ProfileCard from "@/components/ProfileCard";
import { StandaloneBadges } from "@/components/dashboard/Badges";
import PlatformCard from "@/components/PlatformCard";
import AccountVerification from "@/components/AccountVerification";
import ActivityTimeline from "@/components/ActivityTimeline";
import { connectablePlatforms, platformName } from "@/utils/platforms";

type Stats = { rank: number; score: number; streak: number };
type AccountEditor = { platform: string; account?: LinkedAccount };

const visibilityOptions = [
  { id: "GLOBAL_AND_GROUPS", title: "Show on global and group leaderboards", description: "Your ranked progress is visible publicly and in groups you join." },
  { id: "GROUPS_ONLY", title: "Show only in my groups", description: "Your stats and ranking are hidden from public leaderboards." },
] as const;

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<Stats>();
  const [activities, setActivities] = useState<Activity[]>();
  const [activityError, setActivityError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [editor, setEditor] = useState<AccountEditor>();
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");
  const [pendingVisibility, setPendingVisibility] = useState<UserProfile["leaderboardVisibility"]>();
  const [visibilityError, setVisibilityError] = useState("");
  const requestVersion = useRef(0);
  const platformHeading = useRef<HTMLHeadingElement>(null);
  const editorTrigger = useRef<HTMLElement | null>(null);

  const fetchProfile = useCallback(async () => {
    const request = ++requestVersion.current;
    try {
      const profile = await api.getProfile();
      if (request !== requestVersion.current) return;
      const [rank, activity] = await Promise.allSettled([
        profile.leaderboardVisibility === "GROUPS_ONLY" ? undefined : api.getUserRank(profile.id),
        api.getUserActivity(),
      ]);
      if (request !== requestVersion.current) return;
      setUser(profile);
      const ranked = rank.status === "fulfilled" ? rank.value : undefined;
      setStats(ranked ? { rank: ranked.rank, score: ranked.score ?? 0, streak: profile.combinedStreak ?? ranked.currentStreak ?? 0 } : undefined);
      setActivities(activity.status === "fulfilled" ? activity.value : undefined);
      setActivityError(activity.status === "rejected");
      setError(undefined);
    } catch (err) {
      if (request !== requestVersion.current) return;
      if (err instanceof ApiError && err.status === 401) router.replace("/login");
      else setError("Couldn’t load your profile.");
    } finally {
      if (request === requestVersion.current) setLoading(false);
    }
  }, [router]);

  const invalidateProfileRequest = useCallback(() => { requestVersion.current++; }, []);
  useEffect(() => {
    // State is only set once the request has answered, never during the effect itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchProfile();
    return invalidateProfileRequest;
  }, [fetchProfile, invalidateProfileRequest]);

  const profileId = user?.id;
  const hasPendingSync = useEffectEvent(() => !!user?.accounts.some(({ syncStatus }) => syncStatus === "PENDING_SYNC"));
  useEffect(() => {
    if (!profileId) return;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    let opened = false;
    function onUpdate() {
      clearTimeout(refresh);
      refresh = setTimeout(() => void fetchProfile(), 150);
    }
    function onReady() {
      // The profile was fetched a moment ago. Later "ready" events follow a reconnect, when updates may have been missed.
      if (opened || hasPendingSync()) onUpdate();
      opened = true;
    }
    const stop = openLeaderboardStream(new URLSearchParams({ accounts: "1" }),
      { ready: onReady, account: onUpdate, "account-refresh": onUpdate, reset: onUpdate });
    return () => {
      clearTimeout(refresh);
      stop();
    };
  }, [profileId, fetchProfile]);

  async function updateProfile(data: Partial<UserProfile>) {
    const updated = await api.updateProfile(data);
    requestVersion.current++;
    setUser(updated);
  }

  async function updateVisibility(visibility: UserProfile["leaderboardVisibility"]) {
    setPendingVisibility(visibility);
    setVisibilityError("");
    try {
      const updated = await api.updateLeaderboardVisibility(visibility);
      requestVersion.current++;
      setUser(updated);
      if (visibility === "GROUPS_ONLY") setStats(undefined);
      else void fetchProfile();
    } catch (err) {
      setVisibilityError(err instanceof Error ? err.message : "Couldn’t update visibility. Try again.");
    } finally {
      setPendingVisibility(undefined);
    }
  }

  function startEditor(platform: string, account?: LinkedAccount) {
    editorTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConnectError("");
    setEditor({ platform, account });
  }

  async function saveHandle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || connecting) return;
    const username = String(new FormData(event.currentTarget).get("username")).trim();
    if (!username) {
      setConnectError("Enter a coding handle.");
      return;
    }
    setConnecting(true);
    setConnectError("");
    try {
      const account = editor.account
        ? await api.changeAccountHandle(editor.account.id, username)
        : await api.connectAccount(editor.platform, username);
      const previousId = editor.account?.id;
      requestVersion.current++;
      setUser((current) => current && {
        ...current, accounts: [...current.accounts.filter(({ id }) => id !== previousId && id !== account.id), account],
      });
      setEditor(undefined);
      if (previousId) void fetchProfile();
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : "Couldn’t save this handle. Try again.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectAccount(accountId: number) {
    await api.disconnectAccount(accountId);
    requestVersion.current++;
    setUser((current) => current && { ...current, accounts: current.accounts.filter(({ id }) => id !== accountId) });
    void fetchProfile();
  }

  function verified(account: LinkedAccount) {
    requestVersion.current++;
    setUser((current) => current && {
      ...current, accounts: current.accounts.map((linked) => linked.id === account.id ? account : linked),
    });
    void fetchProfile();
  }

  if (loading) return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"><ProfileSkeleton label="Loading profile" /></div>
  );
  if (!user) return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 solar-panel p-4 text-sm text-danger">{error} <Button variant="outline" onClick={() => { setLoading(true); void fetchProfile(); }}>Retry</Button></div>}
    </div>
  );

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-6xl gap-5">
        <ProfileCard user={user} stats={stats} onUpdate={updateProfile} />
        {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{error} <Button variant="ghost" size="sm" onClick={() => void fetchProfile()}>Retry</Button></p>}
        {needsOnboarding(user) && (
          <section aria-labelledby="resume-setup" className="flex flex-wrap items-center justify-between gap-3 solar-panel p-4">
            <div><h2 id="resume-setup" className="font-semibold text-ink">Finish setting up your profile</h2><p className="mt-1 text-sm text-muted">Pick up where you left off.</p></div>
            <Button asChild variant="outline"><Link href="/onboarding">Resume setup</Link></Button>
          </section>
        )}

        <StandaloneBadges userId={user.id} owner />

        <section id="connected-platforms" aria-labelledby="platforms-title" className="-mb-2 scroll-mt-20">
          <h2 id="platforms-title" ref={platformHeading} tabIndex={-1} className="text-xl font-bold text-ink">Connected platforms</h2>
          {user.accounts.some(({ verifiedAt }) => !verifiedAt) && <p className="mt-1 text-sm text-muted">Use Verify handle to resume ownership verification.</p>}
        </section>

        <BentoGrid className="w-full md:[grid-template-rows:auto_minmax(18rem,auto)_minmax(18rem,auto)_1fr]">
          {connectablePlatforms.map((platform) => {
            const account = user.accounts.find((item) => item.platform.toLowerCase() === platform);
            return (
              <BentoGridItem key={platform}
                header={
                  <PlatformCard bare platform={platform} account={account}
                    onConnect={() => startEditor(platform)}
                    onChangeHandle={() => startEditor(platform, account)}
                    onDisconnect={async () => { if (account) await disconnectAccount(account.id); }}
                    onRestoreFocus={() => platformHeading.current?.focus()}
                    ownership={account && <AccountVerification key={account.id} account={account} onVerified={verified} />} />
                } />
            );
          })}

          <BentoGridItem titleFirst labelledBy="activity-title" className="md:col-span-2 md:row-span-3"
            icon={<Zap size={18} aria-hidden="true" className="text-warning" />}
            title={<h2 id="activity-title">Recent activity</h2>}
            description="Updates appear as your coding platforms sync."
            header={activityError ? (
              <p role="alert" className="text-sm text-danger">
                Couldn’t load your activity. <Button variant="outline" size="sm" onClick={() => void fetchProfile()}>Retry</Button>
              </p>
            ) : <ActivityTimeline bare activities={activities ?? []} />} />

          <BentoGridItem titleFirst labelledBy="visibility-title"
            icon={<Lock size={18} aria-hidden="true" className="text-accent" />}
            title={<h2 id="visibility-title">Leaderboard visibility</h2>}
            header={
              <div className="flex-1">
                <fieldset aria-labelledby="visibility-title" disabled={!!pendingVisibility} className="divide-y divide-line/60">
                  {visibilityOptions.map(({ id, title, description }) => (
                    <label className="flex cursor-pointer items-start gap-3 py-3.5 first:pt-0" key={id}>
                      <input type="radio" name="visibility" checked={(pendingVisibility ?? user.leaderboardVisibility) === id}
                        className="mt-1 size-4 shrink-0 accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onChange={() => void updateVisibility(id)} />
                      <span><span className="block text-sm font-semibold text-ink">{title}</span><span className="block text-sm text-muted">{description}</span></span>
                    </label>
                  ))}
                </fieldset>
                {pendingVisibility && <p role="status" className="mt-2 text-sm text-muted">Saving visibility…</p>}
                {visibilityError && <p role="alert" className="mt-2 text-sm text-danger">{visibilityError}</p>}
              </div>
            } />
        </BentoGrid>
      </div>

      <Dialog open={!!editor} onOpenChange={(open) => { if (!open && !connecting) setEditor(undefined); }}>
        {editor && <DialogContent className="solar-panel" showCloseButton={!connecting}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = editorTrigger.current;
            if (trigger?.isConnected) trigger.focus();
            else platformHeading.current?.focus();
          }}>
          <DialogHeader>
            <DialogTitle>{editor.account ? "Change" : "Connect"} {platformName(editor.platform)} handle</DialogTitle>
            <DialogDescription>{editor.account
              ? `This will replace @${editor.account.username}. Past activity stays in your history. Verify the new handle to compete.`
              : "Use the public username from this coding platform."}</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveHandle} onChange={() => setConnectError("")}>
            <div className="grid gap-1.5">
              <Label htmlFor="account-handle">Coding handle</Label>
              <Input id="account-handle" name="username" defaultValue={editor.account?.username} maxLength={100}
                autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={connecting} required />
            </div>
            {connectError && <p role="alert" className="mt-3 text-sm text-danger">{connectError}</p>}
            <DialogFooter className="mt-4">
              <Button variant="outline" disabled={connecting} onClick={() => setEditor(undefined)}>Cancel</Button>
              <Button type="submit" disabled={connecting}>{connecting ? "Saving…" : editor.account ? "Replace handle" : "Connect handle"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>}
      </Dialog>
    </div>
  );
}
