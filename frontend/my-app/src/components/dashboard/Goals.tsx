"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Snowflake, Trash2 } from "lucide-react";
import { api, ApiError, type Goal, type GoalDifficulty, type GoalPeriod, type GoalsData } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";
import { platformName, platforms } from "@/utils/platforms";

const ANY = "any";
const triggerClass = "h-10 w-full";

function Choice({ id, value, onChange, options, disabled, describedBy }: {
  id: string; value: string; onChange: (value: string) => void; options: Array<[string, string]>; disabled?: boolean; describedBy?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className={triggerClass} aria-describedby={describedBy}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([optionValue, label]) => <SelectItem key={optionValue} value={optionValue}>{label}</SelectItem>)}</SelectContent>
    </Select>
  );
}
const periodLabel: Record<GoalPeriod, string> = { DAILY: "Daily", WEEKLY: "Weekly" };
const difficultyLabel: Record<GoalDifficulty, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };

const describe = (goal: Goal) =>
  `${periodLabel[goal.period]} · ${goal.difficulty ? `${difficultyLabel[goal.difficulty]} problems` : "Problems"} · ${goal.platform ? platformName(goal.platform) : "Any platform"}`;

const formatDay = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

function GoalRow({ goal, busy, onTarget, onRemove }: { goal: Goal; busy: boolean; onTarget: (target: number) => void; onRemove: () => void }) {
  const { progress } = goal;
  const id = useId();
  const current = progress.current ?? 0;
  const pct = Math.min(100, Math.round((current / goal.target) * 100));
  return (
    <li className="grid gap-2 rounded-2xl solar-inset p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={id} className="text-sm font-semibold text-ink">{describe(goal)}</p>
        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor={`${id}-target`}>Target for {describe(goal)}</label>
          <Input id={`${id}-target`} type="number" inputMode="numeric" min={1} max={500} defaultValue={goal.target} disabled={busy}
            className="h-8 w-16 px-2 text-center" onBlur={(event) => {
              const value = Number(event.currentTarget.value);
              if (Number.isInteger(value) && value >= 1 && value <= 500 && value !== goal.target) onTarget(value);
              else event.currentTarget.value = String(goal.target);
            }} />
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Remove goal: ${describe(goal)}`} disabled={busy} onClick={onRemove}><Trash2 aria-hidden /></Button>
        </div>
      </div>
      {progress.status === "ok" ? (
        <>
          <div role="progressbar" aria-labelledby={id} aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={Math.min(current, goal.target)}
            aria-valuetext={`${current} of ${goal.target}${progress.done ? ", goal met" : ""}`} className="h-2.5 overflow-hidden rounded-full bg-line/60">
            <div className={cn("h-full rounded-full transition-[width] motion-reduce:transition-none", progress.done ? "bg-verified" : "bg-solar-heat")} style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-muted">
            <span className="font-semibold text-ink">{current}</span> of {goal.target} {progress.done ? "· Goal met" : goal.period === "DAILY" ? "today" : `this week (${formatDay(progress.start)} to ${formatDay(progress.end)})`}
          </p>
        </>
      ) : <p className="text-xs text-muted">{progress.reason ?? "Progress isn’t available for this goal."} This isn’t zero progress.</p>}
    </li>
  );
}

function AddGoal({ onAdd, pending }: { onAdd: (goal: { period: GoalPeriod; target: number; platform: string | null; difficulty: GoalDifficulty | null }) => void; pending: boolean }) {
  const uid = useId();
  const [period, setPeriod] = useState<GoalPeriod>("DAILY");
  const [difficulty, setDifficulty] = useState(ANY);
  const [platform, setPlatform] = useState(ANY);
  const hasDifficulty = difficulty !== ANY;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onAdd({
      period, target: Number(form.get("target")),
      platform: hasDifficulty ? "leetcode" : platform === ANY ? null : platform, difficulty: hasDifficulty ? (difficulty as GoalDifficulty) : null,
    });
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end">
      <div className="grid gap-1"><label htmlFor={`${uid}-period`} className="text-xs font-medium text-muted">Period</label>
        <Choice id={`${uid}-period`} value={period} onChange={(value) => setPeriod(value as GoalPeriod)} options={[["DAILY", "Daily"], ["WEEKLY", "Weekly"]]} /></div>
      <div className="grid gap-1"><label htmlFor={`${uid}-target`} className="text-xs font-medium text-muted">Problems</label>
        <Input id={`${uid}-target`} name="target" type="number" inputMode="numeric" min={1} max={500} defaultValue={3} required /></div>
      <div className="grid gap-1"><label htmlFor={`${uid}-platform`} className="text-xs font-medium text-muted">Platform</label>
        <Choice id={`${uid}-platform`} value={hasDifficulty ? "leetcode" : platform} onChange={setPlatform} disabled={hasDifficulty}
          options={[[ANY, "Any platform"], ...platforms.map((p): [string, string] => [p, platformName(p)])]} /></div>
      <div className="grid gap-1"><label htmlFor={`${uid}-difficulty`} className="text-xs font-medium text-muted">Difficulty</label>
        <Choice id={`${uid}-difficulty`} value={difficulty} onChange={setDifficulty} describedBy={`${uid}-hint`}
          options={[[ANY, "Any difficulty"], ...(Object.keys(difficultyLabel) as GoalDifficulty[]).map((d): [string, string] => [d, `${difficultyLabel[d]} (LeetCode)`])]} /></div>
      <Button type="submit" disabled={pending}><Plus aria-hidden /> Add goal</Button>
      <p id={`${uid}-hint`} className="text-xs text-muted sm:col-span-2 lg:col-span-5">Only LeetCode reports difficulty, so difficulty goals use LeetCode.</p>
    </form>
  );
}

export default function Goals() {
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["goals"], queryFn: ({ signal }) => api.getGoals(signal), staleTime: 30_000 });
  const mutation = useMutation({
    mutationFn: (run: () => Promise<GoalsData>) => run(),
    onSuccess: (data) => { setMessage(""); client.setQueryData(["goals"], data); void client.invalidateQueries({ queryKey: ["progress"] }); },
    onError: (error) => setMessage(error instanceof ApiError ? error.message : "Couldn’t save that. Try again."),
  });
  const busy = mutation.isPending;
  const data = query.data;

  return (
    <section aria-labelledby="panel-goals" className="solar-panel min-w-0 p-4 sm:p-5">
      <div className="mb-3">
        <h3 id="panel-goals" className="font-display text-lg font-bold text-ink">Goals</h3>
        <p className="text-xs text-muted">Daily and weekly targets{data ? `, counted in ${data.timezone}. Weeks run Monday to Sunday.` : "."}</p>
      </div>
      {query.isPending ? <Skeleton className="h-24 rounded-2xl" />
        : query.isError || !data ? (
          <p role="alert" className="text-sm text-danger">Couldn’t load your goals. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>
        ) : (
          <div className="grid gap-4">
            {data.goals.length ? (
              <ul className="grid gap-2.5 md:grid-cols-2">
                {data.goals.map((goal) => (
                  <GoalRow key={`${goal.id}-${goal.target}`} goal={goal} busy={busy}
                    onTarget={(target) => mutation.mutate(() => api.updateGoal(goal.id, target))}
                    onRemove={() => mutation.mutate(() => api.deleteGoal(goal.id))} />
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No goals yet. Set a daily or weekly target to see your progress here.</p>}
            <AddGoal pending={busy} onAdd={(goal) => mutation.mutate(() => api.createGoal(goal))} />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl solar-inset p-3">
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-1.5 font-semibold text-ink"><Snowflake className="size-4 text-codeforces" aria-hidden /> Streak freeze</p>
                <p className="text-xs text-muted">
                  {data.freeze.eligibleDate
                    ? `You missed ${formatDay(data.freeze.eligibleDate)}. Use this week’s freeze to keep your streak. It won’t add a day to it.`
                    : data.freeze.usedThisWeek >= data.freeze.perWeek ? "Nothing to protect right now."
                    : data.freeze.reason ?? "One freeze a week keeps your streak alive after a missed day."}
                  {" "}{data.freeze.usedThisWeek}/{data.freeze.perWeek} used this week.
                </p>
              </div>
              <Button variant="outline" size="sm" disabled={busy || !data.freeze.eligibleDate}
                onClick={() => mutation.mutate(() => api.useStreakFreeze(data.freeze.eligibleDate ?? undefined))}>Use freeze</Button>
            </div>
            <p role="status" className={cn("text-sm text-danger", !message && "sr-only")}>{message}</p>
          </div>
        )}
    </section>
  );
}
