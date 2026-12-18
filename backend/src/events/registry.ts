import { refreshUserLeaderboard } from "../jobs/refreshLeaderboard.js";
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
