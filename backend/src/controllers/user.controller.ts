import { Response } from "express";
import prisma from "../config/db.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { VALID_BRANCHES } from "../utils/constants.js";
import { getAdapter, isPlatform } from "../platforms/index.js";
import { publishAccountTask } from "../queues/accountTasks.js";
import { isPermanentError } from "../queues/errors.js";
import { getContext } from "../utils/requestContext.js";
import { clearCachePrefix, invalidateLeaderboard } from "../utils/cache.js";
import logger from "../utils/logger.js";
import type { AccountQueueTask } from "@prisma/client";

const accountStatusSelect = {
  id: true, platform: true, username: true, syncStatus: true, lastSyncedAt: true, lastError: true, activitySupported: true,
} as const;

async function publishSoon(task: AccountQueueTask) {
  // Prefer handing the task to Redis before responding. The database copy
  // remains available to the dispatcher if publication is slow or fails.
  if (!process.env.REDIS_URL) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      publishAccountTask(task),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, 100); }),
    ]);
  } catch (error) {
    logger.warn("Immediate account task publication failed", { taskId: task.id, error });
  } finally {
    clearTimeout(timer);
  }
}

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
        leaderboardVisibility: true as any,
        accounts: {
          select: accountStatusSelect,
        },
      } as any,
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
    const { user, task } = await prisma.$transaction(async (tx) => {
      const previous = timezone ? await tx.user.findUnique({ where: { id: userId }, select: { timezone: true } }) : null;
      const user = await tx.user.update({
        where: { id: userId },
        data: { name, batch, branch, avatarUrl, timezone },
        select: {
          id: true, email: true, name: true, batch: true, branch: true, avatarUrl: true,
          timezone: true, combinedStreak: true, createdAt: true, leaderboardVisibility: true,
          accounts: { select: accountStatusSelect },
        },
      });
      const task = previous && previous.timezone !== timezone
        ? await tx.accountQueueTask.create({ data: { userId, requestId: getContext()?.requestId } })
        : null;
      return { user, task };
    });
    if (task) void publishSoon(task);
    res.json(user);
  } catch (error) {
    logger.error("Update profile error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const connectAccount = async (req: AuthRequest, res: Response) => {
  const { username } = req.body;
  const platform = String(req.body.platform).toLowerCase();
  const userId = req.userId!;
  if (!isPlatform(platform)) return res.status(400).json({ message: "Invalid platform" });

  try {
    if (await prisma.linkedAccount.findFirst({ where: { userId, platform }, select: { id: true } })) {
      return res.status(400).json({ message: "Account already connected for this platform" });
    }

    try {
      await getAdapter(platform).fetchProfile(username);
    } catch (error) {
      logger.warn("Account handle validation failed", { platform, error });
      return isPermanentError(error)
        ? res.status(400).json({ message: "Platform account not found" })
        : res.status(503).json({ message: "Platform unavailable. Try again shortly." });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Serialize the final duplicate check without holding a lock during the platform lookup.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (await tx.linkedAccount.findFirst({ where: { userId, platform }, select: { id: true } })) return null;
      const account = await tx.linkedAccount.create({
        data: { userId, platform, username },
        select: accountStatusSelect,
      });
      const task = await tx.accountQueueTask.create({
        data: { userId, accountId: account.id, platform, requestId: getContext()?.requestId },
      });
      return { account, task };
    });
    if (!result) return res.status(400).json({ message: "Account already connected for this platform" });

    await publishSoon(result.task);
    const statusUrl = `/users/accounts/${result.account.id}/status`;
    res.location(statusUrl).status(202).json({ ...result.account, statusUrl });
  } catch (error) {
    logger.error("Connect account error", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getAccountStatus = async (req: AuthRequest, res: Response) => {
  const account = await prisma.linkedAccount.findFirst({
    where: { id: Number(req.params.id), userId: req.userId },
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
      const account = await tx.linkedAccount.findUnique({ where: { id }, select: { userId: true } });
      if (!account) return { status: 404, message: "Account not found" };
      if (account.userId !== userId) return { status: 403, message: "Unauthorized" };

      const removed = await tx.linkedAccount.deleteMany({ where: { id, userId } });
      if (!removed.count) return { status: 404, message: "Account not found" };
      const task = await tx.accountQueueTask.create({ data: { userId, requestId: getContext()?.requestId } });
      return { status: 200, message: "Account disconnected successfully", task };
    });
    if (result.task) {
      clearCachePrefix("leaderboard:");
      void publishSoon(result.task);
    }
    res.status(result.status).json({ message: result.message });
  } catch (error) {
    logger.error("Disconnect account error", { error });
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getAccounts = async (req: AuthRequest, res: Response) => {
  try {
    const accounts = await prisma.linkedAccount.findMany({
      where: { userId: req.userId },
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
      where: { userId: req.userId },
      select: { id: true, platform: true, username: true, createdAt: true }
    });

    const accountIds = accounts.map(a => a.id);

    // Fetch daily activities (problems solved)
    const dailyActivities = await prisma.dailyActivity.findMany({
      where: { linkedAccountId: { in: accountIds } },
      orderBy: { date: 'desc' },
      take: 20
    });

    // Transform into "Activity" shape
    const activities = dailyActivities.map(activity => {
      const account = accounts.find(a => a.id === activity.linkedAccountId);
      return {
        id: `daily-${activity.id}`,
        type: 'solve', // Icon type
        title: `Solved ${activity.count} problems`,
        description: `${account?.platform} (${account?.username})`,
        date: activity.date.toISOString(), // Send ISO date, let frontend format
        timestamp: activity.date.getTime()
      };
    });

    // Also include "Account Connected" events
    const connectionEvents = accounts.map(account => ({
      id: `conn-${account.id}`,
      type: 'connection',
      title: `Connected ${account.platform}`,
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
        leaderboardVisibility: true as any,
        accounts: {
          select: accountStatusSelect,
        },
      } as any,
    });



    res.json(fullProfile);
  } catch (error) {
    logger.error("Update visibility error:", { error: error });
    res.status(500).json({ message: "Internal server error" });
  }
};
