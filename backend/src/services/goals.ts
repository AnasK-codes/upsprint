import { Prisma, type GoalDifficulty, type GoalPeriod } from "@prisma/client";
import prisma from "../config/db.js";
import { refreshUserActivity } from "../jobs/activityProjection.js";
import { eligibleAccount } from "../leaderboard/eligibility.js";
import { invalidateLeaderboard } from "../leaderboard/cache.js";
import { publishSoon, queueLeaderboardProjection } from "../queues/accountTasks.js";
import { calendarDay } from "../utils/activityDays.js";
import {
  FREEZES_PER_WEEK, evaluateFreezeDay, freezeEligibility, freezeMessages, isoDay, localMidnight, parseDay, periodBounds, weekStart,
} from "../utils/goalMath.js";
import { DAY_MS } from "../utils/progressMath.js";
import { invalidateProgress } from "./progressCache.js";

export const MAX_ACTIVE_GOALS = 10;

export class GoalError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type Db = Prisma.TransactionClient;
type GoalInput = { period: GoalPeriod; target: number; platform?: string | null; difficulty?: GoalDifficulty | null };
type Counts = { day: Date; platform: string; count: number };
type Baseline = { id: number; easy: number | null; medium: number | null; hard: number | null };

const DIFFICULTY_KEY = { EASY: "easy", MEDIUM: "medium", HARD: "hard" } as const;

async function freezeContext(db: Db, userId: number, today: number) {
  const from = new Date(today - 14 * DAY_MS);
  const [active, freezes] = await Promise.all([
    db.$queryRaw<Array<{ day: Date }>>`
      SELECT DISTINCT d.date::date AS day
      FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
      WHERE a."userId" = ${userId} AND ${eligibleAccount("a")} AND d.count > 0 AND d.date >= ${from}::date`,
    db.streakFreeze.findMany({ where: { userId, date: { gte: from } }, select: { date: true }, orderBy: { date: "asc" } }),
  ]);
  return {
    today,
    active: new Set(active.map((row) => row.day.getTime())),
    frozen: new Set(freezes.map((row) => row.date.getTime())),
  };
}

function freezeSummary(context: Awaited<ReturnType<typeof freezeContext>>) {
  const start = weekStart(context.today);
  const used = [...context.frozen].filter((day) => day >= start && day <= start + 6 * DAY_MS).length;
  const { date, block } = freezeEligibility(context);
  return {
    perWeek: FREEZES_PER_WEEK, usedThisWeek: used, weekStart: isoDay(start), weekEnd: isoDay(start + 6 * DAY_MS),
    eligibleDate: date === null ? null : isoDay(date),
    reason: block === null ? null : freezeMessages[block],
    frozenDays: [...context.frozen].sort((a, b) => a - b).map(isoDay),
  };
}

/** Counts the goal's solved problems in [start, end], or null when the platform can't report them. */
function periodProgress(goal: { period: GoalPeriod; target: number; platform: string | null }, rows: Counts[], today: number) {
  const { start, end } = periodBounds(goal.period, today);
  const current = rows
    .filter((row) => row.day.getTime() >= start && row.day.getTime() <= end && (!goal.platform || row.platform === goal.platform))
    .reduce((total, row) => total + row.count, 0);
  return { start, end, current };
}

export async function listGoals(userId: number, now = new Date()) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
  const today = calendarDay(now, user.timezone).getTime();
  const [goals, accounts, context] = await Promise.all([
    prisma.goal.findMany({ where: { userId, archivedAt: null }, orderBy: { id: "asc" } }),
    prisma.linkedAccount.findMany({ where: { userId, archivedAt: null }, select: { id: true, platform: true, activitySupported: true } }),
    freezeContext(prisma, userId, today),
  ]);
  const ids = accounts.map((account) => account.id);
  const weekFrom = new Date(weekStart(today));
  const counts = ids.length ? await prisma.$queryRaw<Counts[]>`
    SELECT d.date::date AS day, a.platform, sum(d.count)::int AS count
    FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
    WHERE a.id = ANY(${ids}::int[]) AND d.date >= ${weekFrom}::date AND d.date <= ${new Date(today)}::date
    GROUP BY 1, 2` : [];

  // Difficulty goals compare today's totals with the last snapshot taken before the period began.
  const leetcode = accounts.filter((account) => account.platform === "leetcode");
  const wantsDifficulty = goals.some((goal) => goal.difficulty);
  const current = wantsDifficulty && leetcode.length
    ? await prisma.platformStatsCurrent.findMany({ where: { linkedAccountId: { in: leetcode.map((a) => a.id) } }, select: { linkedAccountId: true, easy: true, medium: true, hard: true } })
    : [];
  const baselines = new Map<number, Baseline[]>();
  if (wantsDifficulty && leetcode.length) {
    for (const period of new Set(goals.filter((goal) => goal.difficulty).map((goal) => goal.period))) {
      const instant = new Date(localMidnight(periodBounds(period, today).start, user.timezone));
      baselines.set(period === "DAILY" ? 0 : 1, await prisma.$queryRaw<Baseline[]>`
        SELECT a.id, (s."rawData"->>'easy')::int AS easy, (s."rawData"->>'medium')::int AS medium, (s."rawData"->>'hard')::int AS hard
        FROM "LinkedAccount" a
        CROSS JOIN LATERAL (
          SELECT "rawData" FROM "PlatformSnapshot" p
          WHERE p."linkedAccountId" = a.id AND p."createdAt" < ${instant}
          ORDER BY p."createdAt" DESC, p.id DESC LIMIT 1
        ) s
        WHERE a.id = ANY(${leetcode.map((a) => a.id)}::int[])`);
    }
  }

  const items = goals.map((goal) => {
    const { start, end } = periodBounds(goal.period, today);
    const window = { start: isoDay(start), end: isoDay(end) };
    const base = { id: goal.id, period: goal.period, target: goal.target, platform: goal.platform, difficulty: goal.difficulty, createdAt: goal.createdAt };
    const unavailable = (reason: string) => ({ ...base, progress: { ...window, current: null, target: goal.target, done: false, status: "unavailable" as const, reason } });

    if (goal.difficulty) {
      const key = DIFFICULTY_KEY[goal.difficulty];
      if (!leetcode.length) return unavailable("Link a LeetCode account to track difficulty goals.");
      const before = baselines.get(goal.period === "DAILY" ? 0 : 1) ?? [];
      if (before.length < leetcode.length || before.some((row) => row[key] === null)) {
        return unavailable("Needs history from before this period. It will count from the next one.");
      }
      const latest = current.reduce((total, row) => total + (row[key] ?? 0), 0);
      const solved = Math.max(0, latest - before.reduce((total, row) => total + (row[key] ?? 0), 0));
      return { ...base, progress: { ...window, current: solved, target: goal.target, done: solved >= goal.target, status: "ok" as const } };
    }
    const scoped = goal.platform ? accounts.filter((account) => account.platform === goal.platform) : accounts;
    if (!scoped.length) return unavailable(goal.platform ? `Link a ${goal.platform} account to track this goal.` : "Link a platform to track this goal.");
    if (scoped.every((account) => !account.activitySupported)) return unavailable("This platform doesn’t report daily activity.");
    const { current: solved } = periodProgress(goal, counts, today);
    return { ...base, progress: { ...window, current: solved, target: goal.target, done: solved >= goal.target, status: "ok" as const } };
  });

  return { timezone: user.timezone, today: isoDay(today), goals: items, freeze: freezeSummary(context) };
}

export async function createGoal(userId: number, input: GoalInput) {
  const platform = input.difficulty ? "leetcode" : input.platform ?? null;
  if (input.difficulty && input.platform && input.platform !== "leetcode") {
    throw new GoalError("Difficulty goals are only available for LeetCode.", 400);
  }
  await prisma.$transaction(async (tx) => {
    // Two quick clicks must not both pass the checks below.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const active = await tx.goal.findMany({ where: { userId, archivedAt: null }, select: { period: true, platform: true, difficulty: true } });
    if (active.length >= MAX_ACTIVE_GOALS) throw new GoalError(`You can have up to ${MAX_ACTIVE_GOALS} active goals.`, 409);
    if (active.some((goal) => goal.period === input.period && goal.platform === platform && goal.difficulty === (input.difficulty ?? null))) {
      throw new GoalError("You already have a goal like this. Edit its target instead.", 409);
    }
    await tx.goal.create({ data: { userId, period: input.period, target: input.target, platform, difficulty: input.difficulty ?? null } });
  });
}

export async function updateGoalTarget(userId: number, id: number, target: number) {
  const { count } = await prisma.goal.updateMany({ where: { id, userId, archivedAt: null }, data: { target } });
  if (!count) throw new GoalError("Goal not found.", 404);
}

/** Goals are archived rather than deleted, so history stays intact. */
export async function archiveGoal(userId: number, id: number) {
  const { count } = await prisma.goal.updateMany({ where: { id, userId, archivedAt: null }, data: { archivedAt: new Date() } });
  if (!count) throw new GoalError("Goal not found.", 404);
}

export async function applyStreakFreeze(userId: number, requested: string | undefined, now = new Date()) {
  const { task, date } = await prisma.$transaction(async (tx) => {
    // Serialise concurrent requests so two tabs can't both spend the week's freeze.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const context = await freezeContext(tx, userId, calendarDay(now, user.timezone).getTime());
    const eligible = freezeEligibility(context);
    const day = requested ? parseDay(requested) : eligible.date;
    if (day === null) throw new GoalError(freezeMessages[eligible.block ?? "none-missed"], 409);
    const block = evaluateFreezeDay(day, context);
    if (block) throw new GoalError(freezeMessages[block], block === "out-of-range" ? 400 : 409);
    await tx.streakFreeze.create({ data: { userId, date: new Date(day) } });
    await refreshUserActivity(tx, userId, now);
    return { task: await queueLeaderboardProjection(tx, userId), date: day };
  });
  if (task) void publishSoon(task);
  await invalidateLeaderboard();
  await invalidateProgress(userId);
  return { date: isoDay(date) };
}
