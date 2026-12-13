import { Router } from "express";
import prisma from "../config/db.js";
import { strictLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { getPublicStats } from "../services/publicStats.js";
import { collegeInterestBody } from "../validation/schemas.js";

export const marketingRoutes = Router();

marketingRoutes.get("/stats/public", (_req, res) => {
  const counts = getPublicStats();
  if (!counts) {
    return res.set("Cache-Control", "no-store").status(503).json({ message: "Public stats are refreshing" });
  }
  return res.set("Cache-Control", "public, max-age=60, s-maxage=120").json(counts);
});

marketingRoutes.post("/college-interest", strictLimiter, validate({ body: collegeInterestBody }), async (req, res) => {
  const { name, email, college, message } = req.body;
  // Keep repeated or concurrent submissions idempotent, without revealing existing signups.
  await prisma.collegeInterest.createMany({
    data: [{ name, email, college, message: message || null }],
    skipDuplicates: true,
  });
  return res.status(202).json({ message: "Interest submitted" });
});
