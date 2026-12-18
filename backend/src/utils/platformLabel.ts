const LABELS: Record<string, string> = { leetcode: "LeetCode", codeforces: "Codeforces", codechef: "CodeChef", atcoder: "AtCoder" };
export const platformLabel = (platform: string) => LABELS[platform] ?? platform;
