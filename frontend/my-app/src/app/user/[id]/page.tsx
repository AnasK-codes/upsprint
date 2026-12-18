"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { api, ApiError, type LeaderboardEntry } from "@/services/api";
import { ProfileIdentity, ProfileRank, PublicHandles } from "@/components/ProfileSummary";
import ActivityTimeline from "@/components/ActivityTimeline";
import ProgressDashboard from "@/components/dashboard/ProgressDashboard";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export default function UserRankPage() {
  const { id } = useParams();
  const { user: viewer } = useAuth();
  const userId = Number(id);
  const [result, setResult] = useState<{ id: number; data?: LeaderboardEntry; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const validId = Number.isSafeInteger(userId) && userId > 0;

  useEffect(() => {
    if (!validId) return;
    let active = true;
    api.getUserRank(userId).then((data) => {
      if (active) setResult({ id: userId, data });
    }).catch((error: unknown) => {
      if (active) setResult({ id: userId, failed: !(error instanceof ApiError && error.status === 404) });
    });
    return () => { active = false; };
  }, [userId, validId, attempt]);

  const loading = validId && result?.id !== userId;
  const data = validId && !loading ? result?.data : undefined;
  const failed = validId && result?.id === userId && result?.failed;
  const accounts = data?.user.accounts ?? [];
  const name = data?.user.name || accounts[0]?.username || "Anonymous";

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-5xl gap-5">
        <Button asChild variant="outline" size="sm" className="justify-self-start"><Link href="/leaderboard"><ArrowLeft /> Leaderboard</Link></Button>

        {loading ? <div role="status" aria-label="Loading coder profile"><Skeleton className="h-56 rounded-panel" /></div> : data ? (
          <>
            <div className="grid gap-5 solar-panel p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)]">
              <ProfileIdentity name={name} avatarUrl={data.user.avatarUrl} batch={data.user.batch} branch={data.user.branch} accounts={accounts} />
              <ProfileRank rank={data.rank} score={data.rank ? data.score : undefined} streak={data.currentStreak} />
            </div>
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.55fr)]">
              <PublicHandles accounts={accounts} />
              <section aria-labelledby="public-activity">
                <h2 id="public-activity" className="mb-3 text-xl font-bold text-ink">Public activity</h2>
                <ActivityTimeline activities={[]} publicProfile publicStreak={data.currentStreak} />
              </section>
            </div>
            <section aria-labelledby="public-progress" className="grid gap-3">
              <h2 id="public-progress" className="text-xl font-bold text-ink">Progress</h2>
              <ProgressDashboard userId={userId} owner={viewer?.id === userId} />
            </section>
          </>
        ) : (
          <Empty className="solar-inset py-12">
            <EmptyHeader>
              <EmptyTitle>{failed ? "Couldn’t load this profile" : "Public profile unavailable"}</EmptyTitle>
              <EmptyDescription>{failed ? "Try again in a moment." : "This coder may be unranked or may have limited their profile to private groups."}</EmptyDescription>
            </EmptyHeader>
            {failed && <EmptyContent><Button variant="outline" onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }}>Retry</Button></EmptyContent>}
          </Empty>
        )}
      </div>
    </div>
  );
}
