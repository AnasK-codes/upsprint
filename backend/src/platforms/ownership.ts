import { fetchAtCoderPublicAffiliation } from "../services/atcoder.service.js";
import { fetchCodeChefPublicName } from "../services/codechef.service.js";
import { fetchCodeforcesUser } from "../services/codeforces.service.js";
import { fetchLeetCodePublicSummary } from "../services/leetcode.service.js";
import type { PlatformName } from "./types.js";

interface OwnershipProvider {
  field: string;
  settingsUrl: string;
  readProfile: (handle: string) => Promise<{ handle: unknown; field: unknown } | null>;
}

export const ownershipProviders: Record<PlatformName, OwnershipProvider> = {
  leetcode: {
    field: "Summary",
    settingsUrl: "https://leetcode.com/profile/",
    readProfile: (handle) => fetchLeetCodePublicSummary(handle),
  },
  codeforces: {
    field: "First Name (English)",
    settingsUrl: "https://codeforces.com/settings/social",
    async readProfile(handle) {
      const user = await fetchCodeforcesUser(handle, true);
      return { handle: user.handle, field: user.firstName };
    },
  },
  codechef: {
    field: "Full Name",
    settingsUrl: "https://www.codechef.com/settings",
    readProfile: (handle) => fetchCodeChefPublicName(handle),
  },
  atcoder: {
    field: "Affiliation",
    settingsUrl: "https://atcoder.jp/settings",
    readProfile: (handle) => fetchAtCoderPublicAffiliation(handle),
  },
};

export const normalizeHandle = (handle: string) => handle.trim().toLowerCase();
