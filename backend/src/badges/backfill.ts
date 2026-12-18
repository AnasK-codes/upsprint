import prisma from "../config/db.js";
import { awardBadges, syncBadgeCatalog } from "./engine.js";

/** Evaluate every user with a verified account. Resumable: awards are insert-if-absent. */
export async function backfillBadges(options: { announce?: boolean; batch?: number; onProgress?: (users: number, awarded: number) => void } = {}) {
  await syncBadgeCatalog();
  const batch = options.batch ?? 200;
  let after = 0, users = 0, awarded = 0;
  for (;;) {
    const rows = await prisma.$queryRaw<Array<{ userId: number }>>`
      SELECT DISTINCT "userId" FROM "LinkedAccount"
      WHERE "verifiedAt" IS NOT NULL AND "archivedAt" IS NULL AND "userId" > ${after}
      ORDER BY "userId" LIMIT ${batch}`;
    if (!rows.length) break;
    for (const { userId } of rows) {
      awarded += (await awardBadges(userId, { announce: options.announce ?? false })).length;
      users++;
    }
    after = rows[rows.length - 1].userId;
    options.onProgress?.(users, awarded);
  }
  return { users, awarded };
}
