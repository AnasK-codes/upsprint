import { beforeEach, expect, it } from "vitest";
import { prisma, resetDb, seedRankedUser } from "./helpers.js";
import { refreshUserActivity } from "../src/jobs/activityProjection.js";
import { getDailyActivityLeaderboard } from "../src/services/leaderboard.service.js";
import { calendarDay } from "../src/utils/activityDays.js";

beforeEach(resetDb);

it("ranks one entry per visible user over the union of active days", async () => {
  const visible = await seedRankedUser({ email: "visible@example.test", rating: 1500 });
  const hidden = await seedRankedUser({ email: "hidden@example.test", rating: 2000, visibility: "GROUPS_ONLY" });
  const second = await prisma.linkedAccount.create({
    data: { userId: visible.user.id, platform: "codeforces", username: "visible", verifiedAt: new Date() },
  });
  const today = calendarDay(new Date(), "UTC");
  const yesterday = new Date(today.getTime() - 86_400_000);
  await prisma.dailyActivity.createMany({
    data: [
      { linkedAccountId: visible.account.id, date: today, count: 3 },
      { linkedAccountId: second.id, date: today, count: 2 },
      { linkedAccountId: second.id, date: yesterday, count: 4 },
      { linkedAccountId: hidden.account.id, date: today, count: 5 },
    ],
  });
  await prisma.$transaction(async (tx) => {
    await refreshUserActivity(tx, visible.user.id);
    await refreshUserActivity(tx, hidden.user.id);
  });

  const rows = await getDailyActivityLeaderboard(1, 50, { platform: "all" });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ rank: 1, currentStreak: 2, totalActiveDays: 2, user: { id: visible.user.id } });
});
