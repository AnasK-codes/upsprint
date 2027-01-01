import { writePlatformStats } from "../jobs/writePlatformStats.js";
import { codeforcesAdapter } from "../platforms/codeforces.js";
import { Router } from "express";
import prisma from "../config/db.js";
import { fetchCodeforcesUser } from "../services/codeforces.service.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { snapshotLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import logger from "../utils/logger.js";
import { accountIdParams } from "../validation/schemas.js";

const router = Router();

/**
 * Manual snapshot trigger
 * POST /snapshots/codeforces/:accountId
 */
router.post("/codeforces/:accountId", authenticate, snapshotLimiter, validate({ params: accountIdParams }), async (req: any, res) => {
  const accountId = Number(req.params.accountId);

  const account = await prisma.linkedAccount.findUnique({
    where: { id: accountId, archivedAt: null },
  });

  if (!account) {
    return res.status(404).json({ message: "Account not found" });
  }

  if (account.userId !== req.userId) {
    return res.status(403).json({ message: "Unauthorized" });
  }

  if (account.platform !== "codeforces") {
    return res.status(400).json({ message: "Unsupported platform" });
  }

  // Like every other sync: nothing is imported for a handle nobody has proved is theirs.
  if (!account.verifiedAt) {
    return res.status(403).json({ message: "Verify this handle first" });
  }

  let data;
  try {
    data = await fetchCodeforcesUser(account.username);
  } catch (error) {
    logger.warn("Manual Codeforces snapshot failed", { accountId: account.id, error });
    return res.status(502).json({ message: "Codeforces could not be reached. Try again later." });
  }

  const snapshot = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM "LinkedAccount" WHERE id = ${account.id} AND "archivedAt" IS NULL FOR UPDATE
    `;
    if (!rows.length) return undefined;
    const stats = codeforcesAdapter.toStats(data);
    const current = await tx.platformStatsCurrent.findUnique({
      where: { linkedAccountId: account.id }, select: { problemsSolved: true },
    });
    stats.problemsSolved = current?.problemsSolved ?? null;
    return (await writePlatformStats(tx, account.id, stats, new Date()))
      ?? tx.platformSnapshot.findFirst({ where: { linkedAccountId: account.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  });
  if (!snapshot) return res.status(404).json({ message: "Account not found" });

  res.json({ message: "Snapshot created", snapshot });
});

export default router;
