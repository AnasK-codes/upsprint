"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { needsOnboarding } from "@/hooks/useAuth";
import { api, ApiError, openLeaderboardStream, LinkedAccount, UserProfile } from "../../services/api";
import Skeleton from "../../components/Skeleton";
import ProfileCard from "../../components/ProfileCard";
import PlatformCard from "../../components/PlatformCard";
import AccountVerification from "../../components/AccountVerification";
import { Activity } from "../../components/ActivityTimeline";
import dynamic from "next/dynamic";

const ActivityTimeline = dynamic(
  () => import("../../components/ActivityTimeline"),
);
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Lock } from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<
    { rank: number; score: number; streak: number } | undefined
  >();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Connection Modal State
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [connectUsername, setConnectUsername] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [changingAccountId, setChangingAccountId] = useState<number | null>(null);

  const fetchProfile = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const data = await api.getProfile();
      setUser(data);
      setError(null);

      // Fetch dynamic stats only if visible globally
      if (data.leaderboardVisibility !== "GROUPS_ONLY") {
        try {
          const rankData = await api.getUserRank(data.id);
          if (rankData) {
            setStats({
              rank: rankData.rank,
              score: rankData.score || 0,
              streak: data.combinedStreak ?? rankData.currentStreak ?? 0,
            });
          }
        } catch {
          setStats(undefined);
        }
      } else {
        setStats(undefined);
      }

      try {
        const activityData = await api.getUserActivity();
        setActivities(activityData);
      } catch (e) {
        console.error("Failed to fetch activity:", e);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
      } else {
        setError("Failed to load profile");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const profileId = user?.id;
  useEffect(() => {
    if (!profileId) return;
    const stream = openLeaderboardStream(new URLSearchParams({ accounts: "1" }));
    let refresh: ReturnType<typeof setTimeout> | undefined;
    function onUpdate() {
      clearTimeout(refresh);
      refresh = setTimeout(() => void fetchProfile(false), 150);
    }
    for (const event of ["ready", "account", "account-refresh", "reset"]) stream.addEventListener(event, onUpdate);
    stream.addEventListener("end", () => stream.close());
    return () => {
      clearTimeout(refresh);
      stream.close();
    };
  }, [profileId, fetchProfile]);

  const handleUpdateProfile = useCallback(
    async (data: Partial<UserProfile>) => {
      try {
        let updatedUser;
        if (data.leaderboardVisibility) {
          updatedUser = await api.updateLeaderboardVisibility(
            data.leaderboardVisibility,
          );
        } else {
          updatedUser = await api.updateProfile(data);
        }
        setUser(updatedUser);
      } catch (err) {
        console.error(err);
        alert("Failed to update profile");
      }
    },
    [],
  );

  const handleConnectStart = (platform: string, account?: LinkedAccount) => {
    setSelectedPlatform(platform);
    setChangingAccountId(account?.id ?? null);
    setConnectUsername(account?.username ?? "");
    setShowConnectModal(true);
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectUsername) return;

    try {
      setConnecting(true);
      const account = changingAccountId
        ? await api.changeAccountHandle(changingAccountId, connectUsername)
        : await api.connectAccount(selectedPlatform, connectUsername);
      setUser((current) => current && {
        ...current,
        accounts: [...current.accounts.filter(({ id }) => id !== changingAccountId && id !== account.id), account],
      });
      setShowConnectModal(false);
      if (changingAccountId) void fetchProfile(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async (accountId: number) => {
    if (!confirm("Disconnect this account?")) return;
    try {
      await api.disconnectAccount(accountId);
      setUser((current) => current && {
        ...current,
        accounts: current.accounts.filter((account) => account.id !== accountId),
      });
      void fetchProfile(false);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading)
    return (
      <div className="container mx-auto p-6 max-w-4xl space-y-8">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    );

  if (error) return <p role="alert" className="pt-32 text-center text-danger">{error}</p>;
  if (!user) return null;

  const platforms = ["codeforces", "leetcode", "codechef"];

  return (
    <div className="min-h-dvh bg-canvas px-4 pt-12 pb-12 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {needsOnboarding(user) && (
          <section aria-labelledby="resume-setup" className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-surface p-5">
            <div>
              <h2 id="resume-setup" className="font-semibold text-ink">Finish setting up your profile</h2>
              <p className="mt-1 text-sm text-muted">Pick up where you left off.</p>
            </div>
            <Button asChild variant="outline"><Link href="/onboarding">Resume setup</Link></Button>
          </section>
        )}
        {/* Profile Card */}
        <ProfileCard user={user} stats={stats} onUpdate={handleUpdateProfile} />

        {/* Platforms Grid */}
        <section id="connected-platforms" aria-labelledby="platforms-title" className="scroll-mt-20">
          <h2 id="platforms-title" className="mb-2 px-2 text-xl font-bold text-ink">
            Connected Platforms
          </h2>
          {user.accounts.some(({ verifiedAt }) => !verifiedAt) && (
            <p className="mb-4 px-2 text-sm text-muted">Use Verify handle below to resume ownership verification at any time.</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {platforms.map((platform) => {
              const account = user.accounts.find(
                (a) => a.platform.toLowerCase() === platform.toLowerCase(),
              );
              return (
                <PlatformCard
                  key={platform}
                  platform={platform}
                  isConnected={!!account}
                  username={account?.username}
                  syncStatus={account?.syncStatus}
                  lastError={account?.lastError}
                  activitySupported={account?.activitySupported}
                  onConnect={() => handleConnectStart(platform)}
                  onDisconnect={() => account && handleDisconnect(account.id)}
                  onChangeHandle={() => handleConnectStart(platform, account)}
                  ownership={account && (
                    <AccountVerification key={account.id} account={account} onVerified={(verified) => {
                      setUser((current) => current && {
                        ...current, accounts: current.accounts.map((item) => item.id === verified.id ? verified : item),
                      });
                      void fetchProfile(false);
                    }} />
                  )}
                />
              );
            })}
          </div>
        </section>

        {/* Leaderboard Visibility */}
        <div>
          <h2 className="text-xl font-bold text-ink mb-4 px-2 flex items-center gap-2">
            <Lock className="w-5 h-5 text-muted" />
            Leaderboard Visibility
          </h2>
          <div className="bg-surface rounded-[2rem] p-6 border border-line shadow-sm relative overflow-hidden">
            <div className="flex flex-col gap-4">
              <label className="flex items-start gap-4 cursor-pointer group">
                <div className="relative flex items-center">
                  <input
                    type="radio"
                    name="visibility"
                    value="GLOBAL_AND_GROUPS"
                    checked={
                      user.leaderboardVisibility === "GLOBAL_AND_GROUPS" ||
                      !user.leaderboardVisibility
                    }
                    onChange={() =>
                      handleUpdateProfile({
                        leaderboardVisibility: "GLOBAL_AND_GROUPS",
                      })
                    }
                    className="peer sr-only"
                  />
                  <div className="w-5 h-5 rounded-full border-2 border-slate-300 peer-checked:border-indigo-600 peer-checked:bg-indigo-600 transition-all relative">
                    <div className="absolute inset-0 bg-surface rounded-full transform scale-0 peer-checked:scale-50 transition-transform" />
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-ink block group-hover:text-accent transition">
                    Show my stats everywhere
                  </span>
                  <span className="text-muted text-sm">
                    Visible on global leaderboards and groups I join.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-4 cursor-pointer group">
                <div className="relative flex items-center">
                  <input
                    type="radio"
                    name="visibility"
                    value="GROUPS_ONLY"
                    checked={user.leaderboardVisibility === "GROUPS_ONLY"}
                    onChange={() =>
                      handleUpdateProfile({
                        leaderboardVisibility: "GROUPS_ONLY",
                      })
                    }
                    className="peer sr-only"
                  />
                  <div className="w-5 h-5 rounded-full border-2 border-slate-300 peer-checked:border-indigo-600 peer-checked:bg-indigo-600 transition-all relative">
                    <div className="absolute inset-0 bg-surface rounded-full transform scale-0 peer-checked:scale-50 transition-transform" />
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-ink block group-hover:text-accent transition">
                    Show my stats only in groups
                  </span>
                  <span className="text-muted text-sm">
                    Your stats won&apos;t appear on public global leaderboards.
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Gamification Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Activity Timeline */}
          <div className="lg:col-span-2 space-y-6">
            <h3 className="text-xl font-bold text-ink flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                <Zap className="w-4 h-4 text-orange-600" />
              </div>
              Live Activity
            </h3>
            {activities.length > 0 ? (
              <div className="bg-surface rounded-[2rem] p-6 border border-line shadow-xl shadow-slate-200/50">
                <ActivityTimeline activities={activities} />
              </div>
            ) : (
              <div className="p-8 text-center text-muted bg-surface/50 rounded-2xl border border-dashed border-line">
                No recent activity found. Solve some problems!
              </div>
            )}
          </div>
        </div>

        {/* Connect Modal */}
        <AnimatePresence>
          {showConnectModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
              onClick={() => setShowConnectModal(false)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-surface rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
              >
                <div className="p-6">
                  <h3 className="text-lg font-bold text-ink mb-4">
                    {changingAccountId ? "Change" : "Connect"} {selectedPlatform} handle
                  </h3>
                  {changingAccountId && (
                    <p className="text-sm text-muted mb-4">
                      Past activity stays in your history. Verify your new handle to include it in competitions.
                    </p>
                  )}
                  <form onSubmit={handleConnectSubmit}>
                    <input
                      autoFocus
                      type="text"
                      aria-label={`${selectedPlatform} username`}
                      placeholder={`${selectedPlatform} username`}
                      value={connectUsername}
                      onChange={(e) => setConnectUsername(e.target.value)}
                      className="w-full p-3 bg-canvas border border-line rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none mb-4"
                    />
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShowConnectModal(false)}
                        className="flex-1 py-2.5 font-medium text-muted hover:bg-hover rounded-xl transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={connecting || !connectUsername}
                        className="flex-1 py-2.5 font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50"
                      >
                        {connecting ? "Saving…" : changingAccountId ? "Save handle" : "Connect"}
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
