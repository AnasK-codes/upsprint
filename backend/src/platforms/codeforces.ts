import { fetchCodeforcesUser, fetchCodeforcesContests } from "../services/codeforces.service.js";
import type { PlatformAdapter } from "./types.js";

type Profile = Awaited<ReturnType<typeof fetchCodeforcesUser>>;

export const codeforcesAdapter: PlatformAdapter<Profile> = {
  name: "codeforces",
  fetchProfile: (username) => fetchCodeforcesUser(username),
  toStats(data) {
    const rawData = { ...data, maxRating: data.maxRating ?? null };
    // This editable field may contain an active ownership challenge.
    delete rawData.firstName;
    return {
      rating: data.rating ?? null,
      maxRating: data.maxRating ?? null,
      rankTitle: data.rank ?? null,
      // Codeforces exposes no solved count here; maxRating is kept in rawData.
      problemsSolved: null,
      rawData,
    };
  },
  async enrichStats(username, stats) {
    stats.contests = await fetchCodeforcesContests(username);
  },
};
