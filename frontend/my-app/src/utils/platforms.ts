const platformDetails = {
  leetcode: { name: "LeetCode", profile: "https://leetcode.com/u/" },
  codeforces: { name: "Codeforces", profile: "https://codeforces.com/profile/" },
  codechef: { name: "CodeChef", profile: "https://www.codechef.com/users/" },
  atcoder: { name: "AtCoder", profile: "https://atcoder.jp/users/" },
};

/** Platforms with contests, goals and notification follows. AtCoder is connect-and-track only for now. */
export const platforms = ["leetcode", "codeforces", "codechef"];
/** Every platform a user can connect. */
export const connectablePlatforms = Object.keys(platformDetails);

export function platformName(platform: string) {
  return Object.hasOwn(platformDetails, platform) ? platformDetails[platform as keyof typeof platformDetails].name : platform;
}

export function platformProfileUrl(platform: string, handle: string) {
  if (!Object.hasOwn(platformDetails, platform)) return undefined;
  return platformDetails[platform as keyof typeof platformDetails].profile + encodeURIComponent(handle);
}
