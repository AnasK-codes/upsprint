import { Router, type Response } from "express";
import prisma from "../config/db.js";
import { authenticate, type AuthRequest } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { getPreferences } from "../notifications/preferences.js";
import { announce } from "../notifications/service.js";
import { syncUserReminders } from "../notifications/reminders.js";
import { notificationStream, unreadCount } from "../notifications/stream.js";
import logger from "../utils/logger.js";
import { markReadBody, notificationsQuery, preferencesBody } from "../validation/schemas.js";

const router = Router();
const fail = (res: Response, error: unknown, label: string) => { logger.error(label, { error }); res.status(500).json({ message: "Internal server error" }); };

router.get("/", authenticate, validate({ query: notificationsQuery }), async (req: AuthRequest, res) => {
  try {
    const { unread, cursor, limit } = req.query as unknown as { unread: boolean; cursor?: number; limit: number };
    const rows = await prisma.notification.findMany({
      where: { userId: req.userId!, ...(unread ? { readAt: null } : {}), ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: { id: "desc" }, take: limit + 1,
      select: { id: true, type: true, title: true, body: true, url: true, createdAt: true, readAt: true },
    });
    res.set("Cache-Control", "private, no-store");
    res.json({ notifications: rows.slice(0, limit), nextCursor: rows.length > limit ? rows[limit - 1].id : null, unread: await unreadCount(req.userId!) });
  } catch (error) { fail(res, error, "List notifications error:"); }
});

router.post("/read", authenticate, validate({ body: markReadBody }), async (req: AuthRequest, res) => {
  try {
    const body = req.body as { all: true } | { ids: number[] };
    await prisma.notification.updateMany({
      where: { userId: req.userId!, readAt: null, ...("all" in body ? {} : { id: { in: body.ids } }) }, data: { readAt: new Date() },
    });
    res.json({ unread: await unreadCount(req.userId!) });
    void announce(req.userId!); // the bell, and any other open tab
  } catch (error) { fail(res, error, "Mark read error:"); }
});

router.get("/preferences", authenticate, async (req: AuthRequest, res) => {
  try {
    res.set("Cache-Control", "private, no-store");
    res.json(await getPreferences(req.userId!));
  } catch (error) { fail(res, error, "Get preferences error:"); }
});

router.put("/preferences", authenticate, validate({ body: preferencesBody }), async (req: AuthRequest, res) => {
  try {
    const data = req.body;
    await prisma.notificationPreference.upsert({ where: { userId: req.userId! }, create: { userId: req.userId!, ...data }, update: data });
    await syncUserReminders(req.userId!);
    res.json(await getPreferences(req.userId!));
  } catch (error) { fail(res, error, "Update preferences error:"); }
});

router.get("/stream", authenticate, notificationStream);

export default router;
