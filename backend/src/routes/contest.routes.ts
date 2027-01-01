import { Router, type Request, type Response } from "express";
import prisma from "../config/db.js";
import { buildIcs } from "../contests/ics.js";
import { validate } from "../middleware/validate.middleware.js";
import { contestsQuery, idParams } from "../validation/schemas.js";
import logger from "../utils/logger.js";

const router = Router();
type Query = { platform?: string[]; from?: string; to?: string; status: "upcoming" | "all"; limit: number };

async function find(query: Query) {
  const now = new Date();
  const from = query.from ? new Date(query.from) : query.status === "upcoming" ? undefined : new Date(now.getTime() - 30 * 86_400_000);
  const rows = await prisma.contest.findMany({
    where: {
      ...(query.platform?.length ? { platform: { in: query.platform } } : {}),
      ...(query.status === "upcoming" ? { status: "UPCOMING" } : {}),
      startsAt: { ...(from ? { gte: from } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) },
      ...(query.status === "upcoming" && !from ? { startsAt: { gte: new Date(now.getTime() - 6 * 3_600_000), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}),
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }], take: query.limit,
  });
  // A contest that began a few hours ago may still be running.
  return rows.filter((row) => query.status === "all" || row.startsAt.getTime() + row.durationSeconds * 1000 > now.getTime());
}

const shape = (row: Awaited<ReturnType<typeof find>>[number]) => ({
  id: row.id, platform: row.platform, name: row.name, startsAt: row.startsAt, durationSeconds: row.durationSeconds,
  endsAt: new Date(row.startsAt.getTime() + row.durationSeconds * 1000), url: row.url, status: row.status,
});

router.get("/", validate({ query: contestsQuery }), async (req: Request, res: Response) => {
  try {
    const contests = (await find(req.query as unknown as Query)).map(shape);
    // Set only once there is an answer, so an error is never cached.
    res.set("Cache-Control", "public, max-age=60");
    res.json({ contests });
  } catch (error) {
    logger.error("List contests error:", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

const sendIcs = (res: Response, body: string, name: string) => {
  res.set({ "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "public, max-age=300" });
  res.send(body);
};

router.get("/calendar.ics", validate({ query: contestsQuery }), async (req, res) => {
  try {
    sendIcs(res, buildIcs(await find(req.query as unknown as Query)), "upsprint-contests.ics");
  } catch (error) {
    logger.error("Contest feed error:", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/:id/calendar.ics", validate({ params: idParams }), async (req, res) => {
  try {
    const contest = await prisma.contest.findUnique({ where: { id: Number(req.params.id) } });
    if (!contest) return res.status(404).json({ message: "Contest not found" });
    sendIcs(res, buildIcs([contest]), `contest-${contest.id}.ics`);
  } catch (error) {
    logger.error("Contest ics error:", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
