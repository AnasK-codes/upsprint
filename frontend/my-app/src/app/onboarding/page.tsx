"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { needsOnboarding, useAuth } from "@/hooks/useAuth";
import { api, ApiError, type LinkedAccount, type UserProfile } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton } from "@/components/skeletons";
import { PlatformSetup } from "@/components/onboarding/PlatformSetup";
import { GroupSetup } from "@/components/onboarding/GroupSetup";
import { cn } from "@/utils/cn";

const steps = [
  { label: "Basics", title: "Set up your profile", detail: "Add the details that help classmates find you." },
  { label: "Platforms", title: "Link your coding platforms", detail: "Link a handle, then verify it’s yours. UpSprint imports your stats once it’s verified." },
  { label: "Group", title: "Find your study group", detail: "Join with an invite or create a private leaderboard for your group." },
  { label: "Profile", title: "Open your profile", detail: "Your profile brings together your connected platforms, activity, and ranking settings." },
];

const branches = ["CSE", "IT", "ECE", "ME", "EE", "CE", "CHE"];

export default function OnboardingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const complete = !!user && !needsOnboarding(user);
  const userId = user?.id;
  const [profile, setProfile] = useState<UserProfile>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (complete) router.replace("/profile");
  }, [complete, router]);

  useEffect(() => {
    if (!userId || complete) return;
    const request = new AbortController();
    api.getProfile(request.signal).then((data) => {
      if (!request.signal.aborted) setProfile(data);
    }).catch(() => {
      if (!request.signal.aborted) setLoadError(true);
    });
    return () => request.abort();
  }, [userId, complete, attempt]);

  if (loading || (user && !complete && !profile && !loadError)) {
    return (
      <div role="status" aria-label="Loading onboarding" className="mx-auto max-w-5xl px-4 py-12">
        <div className="grid gap-5">
          <div className="grid grid-cols-4 gap-2">{[1, 2, 3, 4].map((step) => <Skeleton key={step} className="h-2 rounded-full" />)}</div>
          <CardSkeleton body="h-64" />
        </div>
      </div>
    );
  }
  if (!user || complete) return null;
  if (loadError || !profile) {
    return (
      <section className="mx-auto max-w-xl space-y-4 px-4 py-12">
        <h1 className="text-2xl font-semibold">Set up your profile</h1>
        <p role="alert" className="text-danger">Couldn’t load your setup progress.</p>
        <Button variant="outline" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Try again</Button>
      </section>
    );
  }
  if (!needsOnboarding(profile)) return (
    <section className="mx-auto max-w-xl space-y-4 px-4 py-12">
      <h1 className="text-2xl font-semibold">Setup is complete</h1>
      <Button asChild><Link href="/profile">Open profile</Link></Button>
    </section>
  );
  return <SetupWizard key={user.id} initialProfile={profile} />;
}

function SetupWizard({ initialProfile }: { initialProfile: UserProfile }) {
  const { finishOnboardingStep } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [furthest, setFurthest] = useState(initialProfile.onboardingStep ?? 0);
  const [step, setStep] = useState(furthest);
  const [busy, setBusy] = useState(false);
  const [childBusy, setChildBusy] = useState(false);
  const [hasGroups, setHasGroups] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const disabled = busy || childBusy;
  const { title, detail } = steps[step];
  const canSkip = step === 1 ? profile.accounts.length === 0 : step === 2 && !hasGroups;
  const nextLabel = step === 3 ? "Open profile" : canSkip ? "Skip step" : "Continue";

  useEffect(() => { heading.current?.focus(); }, [step]);

  function jump(index: number) {
    setError("");
    setStep(index);
  }

  async function advance(action?: () => Promise<void>) {
    if (disabled) return;
    setBusy(true);
    setError("");
    try {
      await action?.();
      const next = step + 1;
      const reached = next > furthest ? await finishOnboardingStep(next) : furthest;
      if (reached >= steps.length) router.replace("/profile");
      else {
        setFurthest(reached);
        jump(next);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn’t save your setup progress. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function saveBasics(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    if (!name) {
      setError("Enter your name to save your profile.");
      return;
    }
    void advance(async () => {
      const updated = await api.updateProfile({
        name, batch: String(fields.get("batch")).trim() || null, branch: String(fields.get("branch")) || null,
      });
      // Accounts start in UTC, which would end streak days, goals and contest times at the wrong hour.
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const unset = updated.timezone === "UTC" && zone && zone !== "UTC";
      setProfile(unset ? await api.updateProfile({ timezone: zone }).catch(() => updated) : updated);
    });
  }

  function saveAccount(account: LinkedAccount) {
    setProfile((previous) => ({
      ...previous,
      accounts: previous.accounts.some(({ id }) => id === account.id)
        ? previous.accounts.map((linked) => linked.id === account.id ? account : linked)
        : [...previous.accounts, account],
    }));
  }

  return (
    <div className="px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden solar-panel md:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Setup steps" className="border-b border-line/60 bg-cream/40 px-4 py-5 sm:px-6 md:border-r md:border-b-0 md:py-8">
          <div className="flex items-baseline justify-between gap-2 md:block">
            <p className="font-display text-lg font-bold text-ink">Profile setup</p>
            <p className="text-xs tabular-nums text-muted md:mt-1">Step {step + 1} of {steps.length}</p>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1 md:grid-cols-1">
            {steps.map(({ label }, index) => (
              <li key={label} className="min-w-0">
                <button type="button" disabled={disabled || index > furthest} aria-current={index === step ? "step" : undefined}
                  onClick={() => jump(index)}
                  className={cn("flex w-full min-w-0 flex-col items-center gap-1.5 rounded-full px-1 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default md:flex-row md:gap-3 md:px-3 md:text-sm",
                    index === step ? "bg-accent text-on-accent shadow-[0_4px_10px_rgb(55_14_19/22%)]" : "text-muted enabled:hover:bg-cream/70")}>
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-current tabular-nums" aria-hidden="true">
                    {index < furthest ? <Check size={12} /> : index + 1}
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <section aria-labelledby="setup-title" className="min-w-0 px-5 py-7 sm:px-9 sm:py-9">
          <div className="grid min-h-[360px] content-start gap-5">
            <div>
              <h1 id="setup-title" ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight text-ink focus:outline-none sm:text-4xl">{title}</h1>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">{detail}</p>
            </div>

            {step === 0 && (
              <form id="profile-basics" onSubmit={saveBasics} onChange={() => setError("")}>
                <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="setup-name">Full name</Label><Input id="setup-name" name="name" defaultValue={profile.name ?? ""} autoComplete="name" maxLength={100} required /></div>
                  <div className="grid gap-1.5"><Label htmlFor="batch">Batch year (optional)</Label><Input id="batch" name="batch" defaultValue={profile.batch ?? ""} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="2027" /></div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="branch">Branch (optional)</Label>
                    <Select name="branch" defaultValue={profile.branch ?? ""}>
                      <SelectTrigger id="branch" className="h-10 w-full">
                        <SelectValue placeholder="Select a branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((branch) => <SelectItem key={branch} value={branch}>{branch}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </fieldset>
              </form>
            )}

            {step === 1 && <PlatformSetup accounts={profile.accounts} onAccount={saveAccount} disabled={disabled} onLinking={setChildBusy} />}
            {step === 2 && <GroupSetup disabled={disabled} onSaving={setChildBusy} onMembership={setHasGroups} />}
            {step === 3 && (
              <div className="solar-inset p-4 text-sm text-muted">
                {profile.accounts.length === 0
                  ? "You can link platforms later from your profile."
                  : profile.accounts.some(({ verifiedAt }) => !verifiedAt)
                    ? "You can finish verifying linked handles in your profile under Connected Platforms."
                    : "You can manage verified handles and see their latest sync status from your profile."}
              </div>
            )}
            {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-4">
            <div className="flex flex-wrap items-center gap-1">
              {step > 0 && <Button variant="ghost" disabled={disabled} onClick={() => jump(step - 1)}><ArrowLeft /> Back</Button>}
              <Button variant="ghost" disabled={disabled} onClick={() => router.push("/profile")}>Finish later</Button>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {step === 0 && <Button variant="ghost" disabled={disabled} onClick={() => void advance()}>Skip step</Button>}
              {step === 0 ? (
                <Button type="submit" form="profile-basics" disabled={disabled}>{busy ? "Saving…" : "Save and continue"} <ArrowRight /></Button>
              ) : (
                <Button disabled={disabled} onClick={() => void advance()}>
                  {busy ? "Saving…" : nextLabel} <ArrowRight />
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
