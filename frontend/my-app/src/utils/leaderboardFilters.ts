export const BOARD_TABS = ["global", "leetcode", "daily", "groups"] as const;
export type BoardTab = typeof BOARD_TABS[number];

export const BOARD_FILTER_OPTIONS = {
  batch: ["All", "2021", "2022", "2023", "2024", "2025", "2026", "2027", "2028", "2029", "2030"],
  branch: ["All", "CSE", "IT", "ECE", "ME", "EE", "CE", "CHE"],
  platform: ["All", "LeetCode", "Codeforces", "CodeChef"],
};

export type BoardFilter = keyof typeof BOARD_FILTER_OPTIONS;
type Search = Pick<URLSearchParams, "get">;

export function readBoardTab(params: Search): BoardTab {
  return BOARD_TABS.find((tab) => tab === params.get("tab")) ?? "global";
}

export function readBoardFilters(params: Search) {
  const selected = (kind: BoardFilter) => {
    const value = params.get(kind)?.toLowerCase();
    return BOARD_FILTER_OPTIONS[kind].find((option) => option.toLowerCase() === value) ?? "All";
  };
  return { batch: selected("batch"), branch: selected("branch"), platform: selected("platform") };
}

export function leaderboardHref(params: URLSearchParams, changes: Partial<Record<BoardFilter | "tab", string>>) {
  const updated = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value === "All" || (key === "tab" && value === "global")) updated.delete(key);
    else updated.set(key, value);
  }
  const search = updated.toString();
  return search ? `/leaderboard?${search}` : "/leaderboard";
}
