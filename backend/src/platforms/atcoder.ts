import { fetchAtCoderProfile, type AtCoderProfile } from "../services/atcoder.service.js";
import type { PlatformAdapter } from "./types.js";

export const atcoderAdapter: PlatformAdapter<AtCoderProfile> = {
  name: "atcoder",
  fetchProfile: (username) => fetchAtCoderProfile(username),
  toStats(profile) {
    // Affiliation is editable and may hold an active ownership challenge, so it is never stored.
    const { username, rating, maxRating, title, globalRank, ratedMatches, lastCompeted } = profile;
    const rawData = { username, rating, maxRating, title, globalRank, ratedMatches, lastCompeted };
    return {
      rating: profile.rating,
      maxRating: profile.maxRating,
      rankTitle: profile.title,
      globalRank: profile.globalRank ?? undefined,
      // AtCoder shows no solved count, difficulty split, topics or submission calendar on the profile page.
      problemsSolved: null,
      rawData,
    };
  },
};
