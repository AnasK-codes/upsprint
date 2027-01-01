import { platformLabel } from "../utils/platformLabel.js";
import { Response } from "express";
import prisma from "../config/db.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { VALID_BRANCHES } from "../utils/constants.js";
import { getAdapter, isPlatform } from "../platforms/index.js";
import { publishSoon, queueLeaderboardProjection } from "../queues/accountTasks.js";
import { isPermanentError } from "../queues/errors.js";
import { getContext } from "../utils/requestContext.js";
import { invalidateLeaderboard } from "../leaderboard/cache.js";
import { getProgress } from "../services/progress.js";
import { listBadges } from "../badges/engine.js";
import { GoalError, applyStreakFreeze, archiveGoal, createGoal, listGoals, updateGoalTarget } from "../services/goals.js";
import { invalidateProgress } from "../services/progressCache.js";
import type { ProgressRange } from "../utils/progressMath.js";
import logger from "../utils/logger.js";
import { normalizeHandle } from "../platforms/ownership.js";
import {
  AccountOwnershipError, accountStatusSelect, createOwnershipChallenge, refreshOwnershipRanks, verifyOwnershipChallenge,
} from "../services/accountOwnership.js";
import { lockLeaderboard } from "../jobs/refreshLeaderboard.js";

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        name: true,
        batch: true,
        branch: true,
        avatarUrl: true,
        timezone: true,
        combinedStreak: true,
        createdAt: true,
        onboardingStep: true,
        leaderboardVisibility: true,
        accounts: {
          where: { archivedAt: null },
          select: accountStatusSelect,
        },
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (error) {
    logger.error("Get profile error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const { name, batch, branch, avatarUrl, timezone } = req.body;

    if (batch && !/^\d{4}$/.test(String(batch))) {
      return res.status(400).json({ message: "Invalid batch year" });
    }

    if (branch && !VALID_BRANCHES.includes(branch)) {
      return res.status(400).json({ message: "Invalid branch" });
    }

    const userId = req.userId!;
    // Node knows a few old zone names PostgreSQL does not, and a stored one would break queries that group days.
    if (timezone) {
      const known = await prisma.$queryRaw<unknown[]>`SELECT 1 FROM pg_timezone_names WHERE lower(name) = lower(${timezone})`;
      if (!known.length) return res.status(400).json({ message: "Use an IANA timezone such as Asia/Kolkata" });
    }
    const { user, task } = await prisma.$transaction(async (tx) => {
      const previous = await tx.user.findUniqueOrThrow({
        where: { id: userId }, select: { name: true, batch: true, branch: true, avatarUrl: true, timezone: true },
      });
      const user = await tx.user.update({
        where: { id: userId },
        data: { name, batch, branch, avatarUrl, timezone },
        select: {
          id: true, email: true, name: true, batch: true, branch: true, avatarUrl: true,
          timezone: true, combinedStreak: true, createdAt: true, onboardingStep: true, leaderboardVisibility: true,
          accounts: { where: { archivedAt: null }, select: accountStatusSelect },
        },
      });
      const changed = previous.name !== user.name || previous.batch !== user.batch ||
        previous.branch !== user.branch || previous.avatarUrl !== user.avatarUrl;
      const task = previous.timezone !== user.timezone
        ? await tx.accountQueueTask.create({ data: { userId, requestId: getContext()?.requestId } })
        : changed ? await queueLeaderboardProjection(tx, userId) : undefined;
      return { user, task };
    });
    if (task) void publishSoon(task);
    await invalidateProgress(userId);
    res.json(user);
  } catch (error) {
    logger.error("Update profile error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const advanceOnboarding = async (req: AuthRequest, res: Response) => {
  const id = req.userId!;
  const { step } = req.body;
  await prisma.user.updateMany({
    where: { id, onboardingStep: step - 1 },
    data: { onboardingStep: step },
  });
  const user = await prisma.user.findUnique({
    where: { id },
    select: { onboardingStep: true },
  });
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.onboardingStep < step) return res.status(409).json({ message: "Finish the current step first." });
  res.json(user);
};

export const checkPlatformHandle = async (req: AuthRequest, res: Response) => {
  const { username } = req.body;
  const platform = String(req.body.platform).toLowerCase();
  try {
    await validatePlatformHandle(platform, username);
    res.json({ valid: true });
  } catch (error) {
    if (error instanceof AccountOwnershipError) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

export const connectAccount = async (req: AuthRequest, res: Response) => {
  const { username } = req.body;
  const platform = String(req.body.platform).toLowerCase();
  const userId = req.userId!;
  if (!isPlatform(platform)) return res.status(400).json({ message: "Invalid platform" });

  try {
    if (await prisma.linkedAccount.findFirst({ where: { userId, platform, archivedAt: null }, select: { id: true } })) {
      return res.status(400).json({ message: "Account already connected for this platform" });
    }

    await validatePlatformHandle(platform, username);

    const result = await prisma.$transaction(async (tx) => {
      // Serialize the final duplicate check without holding a lock during the platform lookup.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (await tx.linkedAccount.findFirst({ where: { userId, platform, archivedAt: null }, select: { id: true } })) return null;
      const account = await tx.linkedAccount.create({
        data: { userId, platform, username },
        select: accountStatusSelect,
      });
      // No sync task here: syncing starts only after ownership is verified.
      return { account };
    });
    if (!result) return res.status(400).json({ message: "Account already connected for this platform" });

    const statusUrl = `/users/accounts/${result.account.id}/status`;
    res.location(statusUrl).status(202).json({ ...result.account, statusUrl });
  } catch (error) {
    if (error instanceof AccountOwnershipError) return res.status(error.status).json({ message: error.message });
    logger.error("Connect account error", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};

async function validatePlatformHandle(platform: string, username: string) {
  try {
    await getAdapter(platform).fetchProfile(username);
  } catch (error) {
    if (isPermanentError(error)) throw new AccountOwnershipError(400, "Platform account not found");
    throw new AccountOwnershipError(503, "Platform unavailable. Try again shortly.");
  }
}

export const changeAccountHandle = async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const userId = req.userId!;
  const { username } = req.body;
  try {
    const account = await prisma.linkedAccount.findFirst({
      where: { id, userId, archivedAt: null }, select: accountStatusSelect,
    });
    if (!account) return res.status(404).json({ message: "Account not found" });
    if (normalizeHandle(account.username) === normalizeHandle(username)) return res.json(account);
    await validatePlatformHandle(account.platform, username);

    const result = await prisma.$transaction(async (tx) => {
      await lockLeaderboard(tx, userId);
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const previous = await tx.linkedAccount.findFirst({ where: { id, userId, archivedAt: null } });
      if (!previous) return null;
      await tx.linkedAccount.update({
        where: { id },
        data: { archivedAt: new Date(), verifiedAt: null, verificationCodeHash: null, verificationExpiresAt: null },
      });
      const replacement = await tx.linkedAccount.create({
        data: { userId, platform: previous.platform, username }, select: accountStatusSelect,
      });
      const projection = previous.verifiedAt ? await refreshOwnershipRanks(tx, userId) : undefined;
      // The replacement is unverified, so it is not synced until ownership is verified.
      return { replacement, projection };
    });
    if (!result) return res.status(409).json({ message: "This account changed. Refresh your profile and try again." });
    if (result.projection) await publishSoon(result.projection);
    const statusUrl = `/users/accounts/${result.replacement.id}/status`;
    return res.location(statusUrl).status(202).json({ ...result.replacement, statusUrl });
  } catch (error) {
    if (error instanceof AccountOwnershipError) return res.status(error.status).json({ message: error.message });
    logger.error("Change account handle failed", { error });
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const startAccountVerification = async (req: AuthRequest, res: Response) => {
  res.set("Cache-Control", "no-store");
  try {
    return res.status(201).json(await createOwnershipChallenge(req.userId!, Number(req.params.id)));
  } catch (error) {
    if (error instanceof AccountOwnershipError) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

export const verifyAccount = async (req: AuthRequest, res: Response) => {
  res.set("Cache-Control", "no-store");
  try {
    return res.json(await verifyOwnershipChallenge(req.userId!, Number(req.params.id)));
  } catch (error) {
    if (error instanceof AccountOwnershipError) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

export const getAccountStatus = async (req: AuthRequest, res: Response) => {
  const account = await prisma.linkedAccount.findFirst({
    where: { id: Number(req.params.id), userId: req.userId, archivedAt: null },
    select: accountStatusSelect,
  });
  if (!account) return res.status(404).json({ message: "Account not found" });
  res.setHeader("Cache-Control", "no-store");
  res.json(account);
};

export const disconnectAccount = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId!;
    const result = await prisma.$transaction(async (tx) => {
      await lockLeaderboard(tx, userId);
      const account = await tx.linkedAccount.findUnique({
        where: { id, archivedAt: null }, select: { userId: true, verifiedAt: true },
      });
      if (!account) return { status: 404, message: "Account not found" };
      if (account.userId !== userId) return { status: 403, message: "Unauthorized" };

      const removed = await tx.linkedAccount.deleteMany({ where: { id, userId, archivedAt: null } });
      if (!removed.count) return { status: 404, message: "Account not found" };
      const task = account.verifiedAt ? await refreshOwnershipRanks(tx, userId) : undefined;
      return { status: 200, message: "Account disconnected successfully", task };
    });
    if (result.task) await publishSoon(result.task);
    res.status(result.status).json({ message: result.message });
  } catch (error) {
    logger.error("Disconnect account error", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getAccounts = async (req: AuthRequest, res: Response) => {
  try {
    const accounts = await prisma.linkedAccount.findMany({
      where: { userId: req.userId, archivedAt: null },
      select: accountStatusSelect,
    });

    res.json(accounts);
  } catch (error) {
    logger.error("Get accounts error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserActivity = async (req: AuthRequest, res: Response) => {
  try {
    const accounts = await prisma.linkedAccount.findMany({
      where: { userId: req.userId, archivedAt: null },
      select: { id: true, platform: true, username: true, createdAt: true }
    });

    const accountIds = accounts.map(a => a.id);

    // Fetch daily activities (problems solved)
    const dailyActivities = await prisma.dailyActivity.findMany({
      where: { linkedAccountId: { in: accountIds }, count: { gt: 0 } },
      orderBy: { date: 'desc' },
      take: 20
    });

    // Transform into "Activity" shape
    const activities = dailyActivities.map(activity => {
      const account = accounts.find(a => a.id === activity.linkedAccountId);
      return {
        id: `daily-${activity.id}`,
        type: 'solve', // Icon type
        // Codeforces days count solved problems. LeetCode and CodeChef only report submissions.
        title: account?.platform === "codeforces"
          ? `Solved ${activity.count} problem${activity.count === 1 ? "" : "s"}`
          : `${activity.count} submission${activity.count === 1 ? "" : "s"}`,
        description: `${platformLabel(account?.platform ?? "")} (${account?.username})`,
        date: activity.date.toISOString(), // Send ISO date, let frontend format
        timestamp: activity.date.getTime()
      };
    });

    // Also include "Account Connected" events
    const connectionEvents = accounts.map(account => ({
      id: `conn-${account.id}`,
      type: 'connection',
      title: `Connected ${platformLabel(account.platform)}`,
      description: `Synced as ${account.username}`,
      date: account.createdAt.toISOString(),
      timestamp: account.createdAt.getTime()
    }));

    // Merge and Sort
    const allActivity = [...activities, ...connectionEvents]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 20); // Limit to recent 20 items

    res.json(allActivity);
  } catch (error) {
    logger.error("Get user activity error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const updateLeaderboardVisibility = async (req: AuthRequest, res: Response) => {
  try {
    const { visibility } = req.body;

    if (!["GLOBAL_AND_GROUPS", "GROUPS_ONLY"].includes(visibility)) {
      return res.status(400).json({ message: "Invalid visibility option" });
    }

    const userId = req.userId!;
    const task = await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { leaderboardVisibility: visibility } });
      return tx.accountQueueTask.create({ data: { userId, requestId: getContext()?.requestId } });
    });
    await invalidateLeaderboard();
    await invalidateProgress(userId);
    void publishSoon(task);

    // Fetch full profile to return (ensures consistent state)
    const fullProfile = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        name: true,
        batch: true,
        branch: true,
        avatarUrl: true,
        timezone: true,
        combinedStreak: true,
        createdAt: true,
        onboardingStep: true,
        leaderboardVisibility: true,
        accounts: {
          where: { archivedAt: null },
          select: accountStatusSelect,
        },
      },
    });



    res.json(fullProfile);
  } catch (error) {
    logger.error("Update visibility error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserProgress = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { range } = req.query as unknown as { range: ProgressRange };
    const progress = await getProgress(id, range, req.userId === id);
    // Hidden profiles look exactly like missing ones.
    if (!progress) return res.status(404).json({ message: "User not found or hidden" });
    res.set("Cache-Control", "private, no-store");
    res.json(progress);
  } catch (error) {
    logger.error("Get user progress error:", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};

function goalFailure(res: Response, error: unknown, label: string) {
  if (error instanceof GoalError) return res.status(error.status).json({ message: error.message });
  logger.error(label, { error });
  return res.status(500).json({ message: "Internal server error" });
}

export const getGoals = async (req: AuthRequest, res: Response) => {
  try {
    res.set("Cache-Control", "private, no-store");
    res.json(await listGoals(req.userId!));
  } catch (error) {
    goalFailure(res, error, "Get goals error:");
  }
};

export const addGoal = async (req: AuthRequest, res: Response) => {
  try {
    await createGoal(req.userId!, req.body);
    res.status(201).json(await listGoals(req.userId!));
  } catch (error) {
    goalFailure(res, error, "Create goal error:");
  }
};

export const editGoal = async (req: AuthRequest, res: Response) => {
  try {
    await updateGoalTarget(req.userId!, Number(req.params.id), req.body.target);
    res.json(await listGoals(req.userId!));
  } catch (error) {
    goalFailure(res, error, "Update goal error:");
  }
};

export const removeGoal = async (req: AuthRequest, res: Response) => {
  try {
    await archiveGoal(req.userId!, Number(req.params.id));
    res.json(await listGoals(req.userId!));
  } catch (error) {
    goalFailure(res, error, "Delete goal error:");
  }
};

export const freezeStreak = async (req: AuthRequest, res: Response) => {
  try {
    await applyStreakFreeze(req.userId!, req.body?.date);
    res.status(201).json(await listGoals(req.userId!));
  } catch (error) {
    goalFailure(res, error, "Streak freeze error:");
  }
};

/** Badges follow the same visibility as progress: public viewers only see GLOBAL_AND_GROUPS users. */
export const getUserBadges = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const owner = req.userId === id;
    const user = await prisma.user.findUnique({ where: { id }, select: { leaderboardVisibility: true } });
    if (!user || (!owner && user.leaderboardVisibility !== "GLOBAL_AND_GROUPS")) {
      return res.status(404).json({ message: "User not found or hidden" });
    }
    res.set("Cache-Control", "private, no-store");
    res.json(await listBadges(id, owner));
  } catch (error) {
    logger.error("Get badges error:", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};
