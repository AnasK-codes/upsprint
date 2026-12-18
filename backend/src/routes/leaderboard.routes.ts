import { Router, type Request, type Response } from "express";
import prisma from "../config/db.js";
import { LEADERBOARD_QUEUE } from "../queues/config.js";
import { getQueue } from "../queues/index.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/admin.middleware.js";
import { strictLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { isPlatform } from "../platforms/index.js";
import { leaderboardFiltersQuery, leaderboardSearchQuery, topNParams, userIdParams } from "../validation/schemas.js";
import { InvalidLeaderboardCursor, type Board } from "../leaderboard/boards.js";
import { verifiedAccount } from "../leaderboard/eligibility.js";
import { bypassCache, sendLeaderboard } from "../leaderboard/cache.js";
import { LeaderboardService } from "../leaderboard/service.js";
import { searchPublicCoders } from "../leaderboard/search.js";
import { leaderboardStream } from "../leaderboard/stream.js";
import logger from "../utils/logger.js";
import { withTraceData } from "../telemetry/trace.js";
import { getContext } from "../utils/requestContext.js";

const router = Router();
const validateFilters = validate({ query: leaderboardFiltersQuery });
const validateTop = validate({ params: topNParams, query: leaderboardFiltersQuery });

function fromQuery(req: Request, view: "score" | "streak" | "leetcode"): Board {
  const platform = String(req.query.platform ?? "").toLowerCase();
  const batch = req.query.batch && req.query.batch !== "All" ? String(req.query.batch) : undefined;
  const branch = req.query.branch && req.query.branch !== "All" ? String(req.query.branch) : undefined;
  if (view === "streak") {
    return { kind: "streak", platform: platform === "all" || isPlatform(platform) ? platform : "leetcode", batch, branch };
  }
  if (view === "leetcode") return { kind: "platform", platform: "leetcode", batch, branch };
  return isPlatform(platform) ? { kind: "platform", platform, batch, branch } : { kind: "global", batch, branch };
}

export function boardReadError(error: unknown, res: Response) {
  if (error instanceof InvalidLeaderboardCursor) return res.status(409).json({ message: error.message });
  logger.error("Leaderboard request failed", { error });
  return res.status(500).json({ message: "Internal server error" });
}

function pageOf(view: "score" | "streak" | "leetcode", top = false) {
  return async (req: Request, res: Response) => {
    try {
      const page = top ? 1 : Number(req.query.page);
      const limit = top ? Number(req.params.n) : Number(req.query.limit);
      const cursor = !top && typeof req.query.cursor === "string" ? req.query.cursor : undefined;
      const result = await LeaderboardService.getPage(fromQuery(req, view), page, limit, cursor, bypassCache(req));
      return sendLeaderboard(req, res, top ? result.data : result);
    } catch (error) {
      return boardReadError(error, res);
    }
  };
}

router.get("/ping", (_req, res) => res.json({ pong: true }));
router.get("/stream", leaderboardStream);
router.get("/", validateFilters, pageOf("score"));
router.get("/top/:n", validateTop, pageOf("score", true));
router.get("/leetcode", validateFilters, pageOf("leetcode"));
router.get("/leetcode/top/:n", validateTop, pageOf("leetcode", true));
router.get("/daily-activity", validateFilters, pageOf("streak"));
router.get("/daily-activity/top/:n", validateTop, pageOf("streak", true));

router.get("/search", validate({ query: leaderboardSearchQuery }), async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    return res.json(await searchPublicCoders(String(req.query.q)));
  } catch (error) {
    return boardReadError(error, res);
  }
});

router.get("/user/:userId", validate({ params: userIdParams, query: leaderboardFiltersQuery }), async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const userId = Number(req.params.userId);
    const user = await prisma.user.findFirst({
      where: { id: userId, leaderboardVisibility: "GLOBAL_AND_GROUPS" },
      select: { id: true, name: true, batch: true, branch: true, avatarUrl: true, combinedStreak: true,
        accounts: { where: verifiedAccount, select: { id: true, platform: true, username: true, currentStreak: true } } },
    });
    if (!user) return res.status(404).json({ message: "User not found or hidden" });
    const board = fromQuery(req, req.query.board === "streak" ? "streak" : "score");
    const rank = await LeaderboardService.getRank(board, userId);
    const around = Number(req.query.around ?? 0);
    const { combinedStreak, ...details } = user;
    if (!rank) {
      if (board.kind === "global" && !board.batch && !board.branch && combinedStreak > 0) {
        return res.json({ rank: 0, score: 0, currentStreak: combinedStreak, user: details });
      }
      return res.status(404).json({ message: "User not ranked on this leaderboard" });
    }
    return res.json({ currentStreak: combinedStreak, ...rank, user: { ...details, ...rank.user },
      ...(around ? { around: await LeaderboardService.getAround(board, userId, around) } : {}) });
  } catch (error) {
    return boardReadError(error, res);
  }
});

router.post("/rebuild", authenticate, requireAdmin, strictLimiter, async (_req, res) => {
  try {
    const job = await getQueue(LEADERBOARD_QUEUE).add("rebuild", withTraceData({ requestId: getContext()?.requestId }));
    res.status(202).json({ message: "Leaderboard rebuild queued", jobId: job.id });
  } catch (error) {
    return boardReadError(error, res);
  }
});

export default router;
