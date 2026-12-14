const platformDetails = {
  leetcode: { name: "LeetCode", profile: "https://leetcode.com/u/" },
  codeforces: { name: "Codeforces", profile: "https://codeforces.com/profile/" },
  codechef: { name: "CodeChef", profile: "https://www.codechef.com/users/" },
};

export const platforms = Object.keys(platformDetails);

export function platformName(platform: string) {
  return Object.hasOwn(platformDetails, platform) ? platformDetails[platform as keyof typeof platformDetails].name : platform;
}

export function platformProfileUrl(platform: string, handle: string) {
  if (!Object.hasOwn(platformDetails, platform)) return undefined;
  return platformDetails[platform as keyof typeof platformDetails].profile + encodeURIComponent(handle);
}
