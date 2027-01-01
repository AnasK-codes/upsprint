import { LeaderboardService } from "../leaderboard/service.js";
import type { GroupMetric } from "../leaderboard/boards.js";
import { bypassCache, sendLeaderboard } from "../leaderboard/cache.js";
import { boardReadError } from "./leaderboard.routes.js";
import logger from "../utils/logger.js";

import { Router } from "express";
import prisma from "../config/db.js";
import { authenticate, type AuthRequest } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { createGroupBody, joinGroupBody, groupIdParams, groupLeaderboardQuery } from "../validation/schemas.js";
import {
  getUserGroups,
  createGroup,
  joinGroup,
  leaveGroup,
  getGroupMembers,
} from "../services/group.service.js";

const router = Router();

async function isMember(userId: number, groupId: number) {
  return Boolean(await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId, groupId } }, select: { id: true },
  }));
}

/**
 * GET /groups/me
 * Fetch groups the authenticated user belongs to
 */
router.get("/me", authenticate, async (req: any, res) => {
  try {
    const userId = req.userId;
    const groups = await getUserGroups(userId);
    res.json(groups.map((g) => g.group));
  } catch (err) {
    logger.error("GET /groups/me error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * POST /groups
 * Create a new group
 */
router.post("/", authenticate, validate({ body: createGroupBody }), async (req: any, res) => {
  try {
    const userId = req.userId;
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Group name is required" });
    }
    if (name.length < 3 || name.length > 50) {
      return res.status(400).json({ message: "Name must be between 3 and 50 characters" });
    }
    if (description && description.length > 200) {
      return res.status(400).json({ message: "Description too long (max 200 chars)" });
    }

    const group = await createGroup(userId, name, description);
    res.json(group);
  } catch (err) {
    logger.error("POST /groups error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * POST /groups/join
 * Join a group via code
 */
router.post("/join", authenticate, validate({ body: joinGroupBody }), async (req: any, res) => {
  try {
    const userId = req.userId;
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({ message: "Invite code is required" });
    }

    const member = await joinGroup(userId, code);
    res.json(member.group);
  } catch (err: any) {
    if (err.message === "Group not found") {
      return res.status(404).json({ message: "Invalid invite code" });
    }
    if (err.message === "Already a member") {
      return res.status(400).json({ message: "You are already a member of this group" });
    }
    logger.error("POST /groups/join error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * POST /groups/:groupId/leave
 * Leave a group
 */
router.post("/:groupId/leave", authenticate, validate({ params: groupIdParams }), async (req: any, res) => {
  try {
    const userId = req.userId;
    const groupId = Number(req.params.groupId);

    if (!await leaveGroup(userId, groupId)) return res.status(404).json({ message: "You are not a member of this group" });
    res.json({ message: "Left group successfully" });
  } catch (err) {
    logger.error("POST /groups/:groupId/leave error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /groups/:groupId/members
 * Get members of a group
 */
router.get("/:groupId/members", authenticate, validate({ params: groupIdParams }), async (req: any, res) => {
  try {
    const groupId = Number(req.params.groupId);
    const userId = req.userId;

    // Check membership
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: {
          userId,
          groupId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({ message: "You are not a member of this group" });
    }

    const members = await getGroupMembers(groupId);
    res.json(members);
  } catch (err) {
    logger.error("GET /groups/:groupId/members error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/:groupId/leaderboard/me", authenticate,
  validate({ params: groupIdParams, query: groupLeaderboardQuery }), async (req: AuthRequest, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const groupId = Number(req.params.groupId);
      if (!await isMember(req.userId!, groupId)) {
        return res.status(403).json({ message: "You are not a member of this group" });
      }
      const metric = req.query.metric as GroupMetric;
      const rank = await LeaderboardService.getRank({ kind: "group", groupId, metric }, req.userId!);
      return rank ? res.json(rank) : res.status(404).json({ message: "User not ranked in this group" });
    } catch (error) {
      return boardReadError(error, res);
    }
  });

/**
 * GET /groups/:groupId/leaderboard
 * Fetch leaderboard for a specific group
 */
router.get("/:groupId/leaderboard", authenticate, validate({ params: groupIdParams, query: groupLeaderboardQuery }), async (req: AuthRequest, res) => {
  try {
    const groupId = Number(req.params.groupId);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const metric = req.query.metric as GroupMetric;
    const cursor = req.query.cursor as string | undefined;
    res.set("Cache-Control", "private, no-store");

    if (isNaN(groupId)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }

    if (!await isMember(req.userId!, groupId)) {
      return res.status(403).json({ message: "You are not a member of this group" });
    }

    const result = await LeaderboardService.getPage({ kind: "group", groupId, metric }, page, limit, cursor, bypassCache(req));
    return sendLeaderboard(req, res, result, true);
  } catch (err) {
    return boardReadError(err, res);
  }
});

export default router;
