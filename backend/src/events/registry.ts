import { refreshUserLeaderboard } from "../jobs/refreshLeaderboard.js";
import { awardBadges, syncBadgeCatalog } from "../badges/engine.js";
import { handleNotification } from "../notifications/consumer.js";
import { registerConsumer } from "./consumers.js";

/**
 * Re-projects one user's boards from PostgreSQL into Redis. Because it reads current state,
 * replaying the whole log converges Redis to today's truth, and redelivery is harmless.
 */
export const leaderboardUpdater = registerConsumer({
  name: "leaderboard-updater",
  types: ["stats.changed"],
  handle: async (event) => { await refreshUserLeaderboard(event.userId, true); },
});

let catalogReady: Promise<void> | undefined;

/** Re-evaluates every badge rule for the user. Awards are insert-if-absent, so redelivery is harmless. */
export const badgeEngine = registerConsumer({
  name: "badge-engine",
  types: ["stats.changed", "contest.finished", "rank.changed", "user.activity", "account.linked"],
  handle: async (event) => {
    catalogReady ??= syncBadgeCatalog().catch((error) => { catalogReady = undefined; throw error; });
    await catalogReady;
    await awardBadges(event.userId);
  },
});

/** Turns badge, rank, contest and account events into notifications and contest reminders. */
export const notificationService = registerConsumer({
  name: "notification-service",
  types: ["badge.awarded", "rank.changed", "contest.finished", "account.linked"],
  handle: handleNotification,
});
