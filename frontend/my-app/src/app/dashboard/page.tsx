"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, needsOnboarding } from "@/hooks/useAuth";
import ProgressDashboard from "@/components/dashboard/ProgressDashboard";
import { DashboardSkeleton } from "@/components/skeletons";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (needsOnboarding(user)) router.replace("/onboarding");
  }, [user, loading, router]);

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-6xl gap-5">
        <header>
          <h1 className="text-4xl font-bold text-ink sm:text-5xl">Dashboard</h1>
          <p className="mt-1 text-muted">Your progress across LeetCode, Codeforces, CodeChef and AtCoder.</p>
        </header>
        {user && !needsOnboarding(user) ? <ProgressDashboard userId={user.id} owner /> : (
          <DashboardSkeleton />
        )}
      </div>
    </div>
  );
}
