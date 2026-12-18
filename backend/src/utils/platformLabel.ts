const LABELS: Record<string, string> = { leetcode: "LeetCode", codeforces: "Codeforces", codechef: "CodeChef" };
export const platformLabel = (platform: string) => LABELS[platform] ?? platform;
