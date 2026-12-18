import type { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { emitEvent } from "../events/outbox.js";
import { computeMetrics } from "./metrics.js";
import { BADGE_RULES, satisfied } from "./rules.js";

/** Make the Badge table match the code catalog. Safe to run any number of times. */
export async function syncBadgeCatalog(db: Prisma.TransactionClient | typeof prisma = prisma) {
  for (const rule of BADGE_RULES) {
    const { code, name, description, icon, category, sortOrder } = rule;
    await db.badge.upsert({ where: { code }, create: { code, name, description, icon, category, sortOrder }, update: { name, description, icon, category, sortOrder } });
  }
}

/**
 * Award every badge the user now qualifies for. Awards are insert-if-absent, so running this
 * twice, or for an event delivered twice, awards nothing new. Badges are never taken away.
 * Pass `announce: false` for a backfill that should not notify anyone.
 */
export async function awardBadges(userId: number, options: { announce?: boolean } = {}) {
  const announce = options.announce ?? true;
  return prisma.$transaction(async (tx) => {
    const metrics = await computeMetrics(tx, userId);
    const earned = BADGE_RULES.filter((rule) => satisfied(rule, metrics));
    if (!earned.length) return [];
    const rows = await tx.$queryRaw<Array<{ code: string; name: string }>>`
      INSERT INTO "UserBadge" ("userId", "badgeId", "awardedAt")
      SELECT ${userId}, b.id, now() FROM "Badge" b WHERE b.code = ANY(${earned.map((rule) => rule.code)}::text[])
      ON CONFLICT DO NOTHING
      RETURNING (SELECT code FROM "Badge" WHERE id = "badgeId") AS code, (SELECT name FROM "Badge" WHERE id = "badgeId") AS name`;
    if (announce) for (const row of rows) await emitEvent(tx, "badge.awarded", userId, { badgeCode: row.code, badgeName: row.name });
    return rows.map((row) => row.code);
  }, { timeout: 30_000 });
}

export async function listBadges(userId: number, includeLocked: boolean) {
  const [badges, mine] = await Promise.all([
    prisma.badge.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true, awardedAt: true } }),
  ]);
  const awarded = new Map(mine.map((row) => [row.badgeId, row.awardedAt]));
  const shape = (badge: (typeof badges)[number]) => ({
    code: badge.code, name: badge.name, description: badge.description, icon: badge.icon, category: badge.category,
  });
  return {
    earned: badges.filter((badge) => awarded.has(badge.id)).map((badge) => ({ ...shape(badge), awardedAt: awarded.get(badge.id)! }))
      .sort((a, b) => b.awardedAt.getTime() - a.awardedAt.getTime()),
    locked: includeLocked ? badges.filter((badge) => !awarded.has(badge.id)).map(shape) : [],
  };
}
