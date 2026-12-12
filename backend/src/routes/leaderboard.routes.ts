import logger from "../utils/logger.js";
import { Router, type Request } from "express";
import prisma from "../config/db.js";
import { getQueue } from "../queues/index.js";
import { LEADERBOARD_QUEUE } from "../queues/config.js";
import { getContext } from "../utils/requestContext.js";
import {
  getLeetCodeLeaderboard,
  getDailyActivityLeaderboard,
  getPlatformLeaderboard,
} from "../services/leaderboard.service.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { getCache, setCache } from "../utils/cache.js";
import { VALID_BRANCHES, VALID_PLATFORMS } from "../utils/constants.js";
import { strictLimiter } from "../middleware/rateLimit.middleware.js";
import { requireAdmin } from "../middleware/admin.middleware.js";
import { competitionRanks } from "../utils/ranking.js";
import { validate } from "../middleware/validate.middleware.js";
import { leaderboardFiltersQuery, topNParams, userIdParams } from "../validation/schemas.js";

const router = Router();

function bypassCache(req: Request) {
  return process.env.BENCH_BYPASS_CACHE === "true" && req.get("X-Bench-Cache") === "bypass";
}

const validateFilters = validate({ query: leaderboardFiltersQuery });

const getCacheKey = (type: string, query: any) => {
  const { batch, branch, platform } = query;
  // Bump version to v2 to invalidate old cache
  const parts = [`leaderboard:v3:${type}`];

  if (batch && batch !== "All") parts.push(`batch=${batch}`);
  if (branch && branch !== "All") parts.push(`branch=${branch}`);
  if (platform && platform !== "All" && platform !== "all") parts.push(`platform=${String(platform).toLowerCase()}`);

  // Include page/limit in cache key to avoid collisions
  const page = query.page || 1;
  const limit = query.limit || 50;
  parts.push(`p=${page}:l=${limit}`);

  return parts.join(":");
};

router.get("/ping", (req, res) => res.json({ pong: true }));

/**
 * GET /leaderboard/daily-activity
 */
router.get("/daily-activity", validateFilters, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const { batch, branch, platform } = req.query;

    const cacheKey = getCacheKey("daily-activity", req.query);
    const bypass = bypassCache(req);
    const cached = bypass ? null : getCache(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const data = await getDailyActivityLeaderboard(page, limit, {
      batch: batch as string,
      branch: branch as string,
      platform: platform as string,
    });

    const response = { page, limit, data };
    if (!bypass) setCache(cacheKey, response, 60); // 1 min cache
    res.json(response);
  } catch (err) {
    logger.error("GET /leaderboard/daily-activity error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard/daily-activity/top/:n
 */
router.get("/daily-activity/top/:n", validate({ params: topNParams }), async (req, res) => {
  try {
    const n = Math.min(100, Number(req.params.n) || 10);
    const cacheKey = `leaderboard:daily-activity:top:${n}`;

    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const data = await getDailyActivityLeaderboard(1, n);

    setCache(cacheKey, data, 60); // 1 min cache
    res.json(data);
  } catch (err) {
    logger.error("GET /leaderboard/daily-activity/top error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard/leetcode
 */
router.get("/leetcode", validateFilters, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const { batch, branch } = req.query;

    const cacheKey = getCacheKey("leetcode", req.query);
    const bypass = bypassCache(req);
    const cached = bypass ? null : getCache(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const data = await getLeetCodeLeaderboard(page, limit, {
      batch: batch as string,
      branch: branch as string,
    });

    const response = { page, limit, data };
    if (!bypass) setCache(cacheKey, response, 60);
    res.json(response);
  } catch (err) {
    logger.error("GET /leaderboard/leetcode error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard/leetcode/top/:n
 */
router.get("/leetcode/top/:n", validate({ params: topNParams }), async (req, res) => {
  try {
    const n = Math.min(100, Number(req.params.n) || 10);
    const cacheKey = `leaderboard:leetcode:top:${n}`;

    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const data = await getLeetCodeLeaderboard(1, n);

    setCache(cacheKey, data, 60); // 1 min cache
    res.json(data);
  } catch (err) {
    logger.error("GET /leaderboard/leetcode/top error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard?page=1&limit=50
 */
router.get("/", validateFilters, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const skip = (page - 1) * limit;

    const { batch, branch, platform } = req.query;

    const cacheKey = getCacheKey("global", req.query);
    const bypass = bypassCache(req);
    const cached = bypass ? null : getCache(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // If specific platform is requested, use platform-specific logic
    if (platform && platform !== "all" && platform !== "All") {
      const platformName = String(platform).toLowerCase();
      const data = await getPlatformLeaderboard(platformName, page, limit, {
        batch: batch as string,
        branch: branch as string
      });

      const response = { page, limit, data };
      if (!bypass) setCache(cacheKey, response, 60);
      return res.json(response);
    }

    // Fallback to Global Leaderboard (Normalized Scores)
    const where: any = {};
    const userWhere: any = {};

    // safely convert batch to number string if valid
    if (batch && batch !== "All") {
      const batchNum = Number(batch);
      if (!isNaN(batchNum)) {
        userWhere.batch = String(batchNum);
      }
    }

    if (branch && branch !== "All") {
      userWhere.branch = String(branch);
    }

    if (Object.keys(userWhere).length > 0) {
      where.user = {
        ...userWhere,
        leaderboardVisibility: "GLOBAL_AND_GROUPS" as any
      };
    } else {
      where.user = {
        leaderboardVisibility: "GLOBAL_AND_GROUPS" as any
      };
    }

    const rows = await prisma.leaderboard.findMany({
      where,
      orderBy: [{ score: "desc" }, { userId: "asc" }],
      skip,
      take: limit,
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    // Rank semantics: standard competition ranking (1,2,2,4) among users who are
    // visible on the global board. With batch/branch filters the rank is the
    // position within the filtered list (not the global rank); without filters
    // it equals Leaderboard.rank, i.e. what /leaderboard/user/:id returns.
    // A page that starts mid-list may begin inside a tie group, so the first
    // row's rank is 1 + the number of rows strictly ahead of it.
    let firstRank = skip + 1;
    if (skip > 0 && rows.length > 0) {
      const ahead = await prisma.leaderboard.count({
        where: { AND: [where, { score: { gt: rows[0].score } }] },
      });
      firstRank = ahead + 1;
    }
    const ranks = competitionRanks(rows, (r) => r.score, skip, firstRank);

    const data = rows.map((row, index) => ({
      ...row,
      rank: ranks[index],
      scoreType: "normalized"
    }));

    const response = { page, limit, data };
    if (!bypass) setCache(cacheKey, response, 60);
    res.json(response);
  } catch (err) {
    logger.error("GET /leaderboard error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard/top/:n
 * Cached for a short TTL
 */
router.get("/top/:n", validate({ params: topNParams }), async (req, res) => {
  try {
    const n = Math.min(100, Number(req.params.n) || 10);
    const cacheKey = `leaderboard:top:${n}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const data = await prisma.leaderboard.findMany({
      where: {
        user: {
          leaderboardVisibility: "GLOBAL_AND_GROUPS",
        } as any,
      },
      orderBy: [{ score: "desc" }, { userId: "asc" }],
      take: n,
      include: { user: { select: { id: true, name: true } } },
    });

    const topRanks = competitionRanks(data, (r) => r.score);
    const mapped = data.map((row, index) => ({
      ...row,
      rank: topRanks[index],
    }));

    setCache(cacheKey, mapped, 30); // 30s TTL
    res.json(mapped);
  } catch (err) {
    logger.error("GET /leaderboard/top error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * GET /leaderboard/user/:userId
 */
router.get("/user/:userId", validate({ params: userIdParams }), async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    const row = await prisma.leaderboard.findFirst({
      where: {
        userId,
        user: {
          leaderboardVisibility: "GLOBAL_AND_GROUPS" as any,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            batch: true,
            branch: true,
            avatarUrl: true,
            accounts: {
              select: {
                id: true,
                platform: true,
                username: true,
                currentStreak: true
              }
            }
          }
        },
      },
    });


    if (!row) {
      // Check if user exists and is visible
      const userCheck = await prisma.user.findFirst({
        where: {
          id: userId,
          leaderboardVisibility: "GLOBAL_AND_GROUPS" as any
        }
      });

      if (!userCheck) {
        return res.status(404).json({ message: "User not found or hidden" });
      }
    }



    const accountWithMaxStreak = await prisma.linkedAccount.findFirst({
      where: {
        userId,
        user: {
          leaderboardVisibility: "GLOBAL_AND_GROUPS" as any
        }
      },
      orderBy: { currentStreak: "desc" },
    });
    const currentStreak = accountWithMaxStreak?.currentStreak || 0;

    if (!row) {
      if (currentStreak > 0) {
        const userDetails = await prisma.user.findFirst({
          where: { id: userId, leaderboardVisibility: "GLOBAL_AND_GROUPS" as any },
          select: { id: true, name: true, avatarUrl: true }
        });

        if (!userDetails) return res.status(404).json({ message: "User not found" });

        return res.json({
          rank: 0,
          score: 0,
          currentStreak,
          user: userDetails
        });
      }
      return res.status(404).json({ message: "User not ranked yet" });
    }

    // Explicitly construct object to avoid potential spread issues or hidden properties
    const responseData = {
      id: row.id,
      userId: row.userId,
      score: row.score,
      rank: row.rank,
      updatedAt: row.updatedAt,
      user: row.user,
      currentStreak: currentStreak
    };

    res.json(responseData);
  } catch (err) {
    logger.error("GET /leaderboard/user error:", { error: err });
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * POST /leaderboard/rebuild (manual trigger)
 * Protect with auth (authenticate middleware)
 */
router.post("/rebuild", authenticate, requireAdmin, strictLimiter, async (_req, res) => {

  try {
    const job = await getQueue(LEADERBOARD_QUEUE).add("rebuild", { requestId: getContext()?.requestId });
    res.status(202).json({ message: "Leaderboard rebuild queued", jobId: job.id });
  } catch (err) {
    logger.error("POST /leaderboard/rebuild error:", { error: err });
    res.status(500).json({ message: "Rebuild failed" });
  }
});


export default router;
