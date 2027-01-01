
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface LeaderboardEntry {
  id: number;
  rank: number;
  position?: number;
  score?: number;
  scoreType?: "normalized" | "leetcode" | "codeforces" | "codechef";
  currentStreak?: number;
  totalActiveDays?: number;
  lastActivityDate?: string;
  user: {
    id: number;
    name: string | null;
    avatarUrl: string | null;
    batch: string | null;
    branch: string | null;
    accounts?: LinkedAccount[];
    /** Verified platforms; sent with the global board. */
    platforms?: string[];
    handle?: string;
  };
}

export type PublicStats = { users: number; linkedAccounts: number; problemsTracked: number; activeStreaks: number };
export type CollegeInterest = { name: string; email: string; college: string; message?: string };

export type PublicCoder = { id: number; name: string | null; handle: string | null; platform: string | null };

export type GroupMetric = "score" | "activity_7d" | "activity_today" | "leetcode_streak" | "total_solved" | "contest_rating";
type BoardFilters = { batch?: string; branch?: string; platform?: string };
type BoardPage = { data: LeaderboardEntry[]; page: number; limit: number; nextCursor: string | null };

function boardParams(filters?: BoardFilters) {
  const params = new URLSearchParams();
  if (filters?.batch && filters.batch !== "All") params.set("batch", filters.batch);
  if (filters?.branch && filters.branch !== "All") params.set("branch", filters.branch);
  if (filters?.platform) params.set("platform", filters.platform);
  return params;
}

function getBoardPage(path: string, page: number, limit: number, filters?: BoardFilters, signal?: AbortSignal) {
  const params = boardParams(filters);
  params.set("page", String(page));
  params.set("limit", String(limit));
  return request<BoardPage>(`${path}?${params}`, { signal });
}

/**
 * Server-sent events that only stay connected while the page is visible. Browsers allow six HTTP/1.1
 * connections per host, so streams left open by hidden tabs or back/forward-cached pages would
 * eventually block every other API request. Returns a function that closes the stream for good.
 */
export function openVisibleStream(path: string, listeners: Record<string, (event: MessageEvent<string>) => void>) {
  let source: EventSource | undefined;
  let done = false;
  const close = () => {
    source?.close();
    source = undefined;
  };
  const stop = () => {
    done = true;
    close();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pagehide", close);
    window.removeEventListener("pageshow", sync);
  };
  function sync() {
    if (done || typeof EventSource === "undefined") return;
    if (document.visibilityState === "hidden") return close();
    if (source) return;
    source = new EventSource(`${API_BASE}${path}`, { withCredentials: true });
    for (const [type, listener] of Object.entries(listeners)) source.addEventListener(type, listener);
    // The server sends "end" when it will not serve this stream any further.
    source.addEventListener("end", stop);
  }
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", close);
  window.addEventListener("pageshow", sync);
  sync();
  return stop;
}

export function openLeaderboardStream(params: URLSearchParams, listeners: Record<string, (event: MessageEvent<string>) => void>) {
  return openVisibleStream(`/leaderboard/stream?${params}`, listeners);
}

export type AccountSyncStatus = "PENDING_SYNC" | "OK" | "FAILED";

export interface LinkedAccount {
  id: number;
  platform: string;
  username: string;
  syncStatus?: AccountSyncStatus;
  lastSyncedAt?: string | null;
  lastError?: string | null;
  activitySupported?: boolean;
  statusUrl?: string;
  verifiedAt?: string | null;
  verificationGraceUntil?: string | null;
}

export interface OwnershipChallenge {
  code: string;
  expiresAt: string;
  field: string;
  settingsUrl: string;
}

export interface UserProfile {
  onboardingStep?: number;
  id: number;
  email: string;
  name: string | null;
  batch: string | null;
  branch: string | null;
  avatarUrl: string | null;
  createdAt: string;
  accounts: LinkedAccount[];
  timezone?: string;
  combinedStreak?: number;
  leaderboardVisibility: "GLOBAL_AND_GROUPS" | "GROUPS_ONLY";
}


export type ProgressRange = "30d" | "90d" | "1y" | "all";
export interface ProgressTopic { tag: string; solved: number; share: number; byPlatform: Record<string, number> }
export interface ProgressWindow {
  days: number;
  byPlatform: Record<string, { activity: { current: number; previous: number }; solved: number | null; rating: number | null }>;
  combined: { activeDays: { current: number; previous: number } };
}
export interface ProgressRanking { rank: number; of: number; percentile: number | null }
export interface ProgressData {
  user: { id: number; name: string | null; avatarUrl: string | null; batch: string | null; branch: string | null };
  range: ProgressRange;
  isOwner: boolean;
  timezone: string;
  generatedAt: string;
  today: string;
  platforms: Array<{
    accountId: number; platform: string; username: string; verified: boolean;
    coverage: { activity: { supported: boolean; from: string | null }; stats: { from: string | null }; difficulty: boolean; contests: number; topics: number };
  }>;
  heatmap: { from: string | null; to: string; days: Array<{ date: string; total: number; byPlatform: Record<string, number> }> };
  ratings: Record<string, {
    current: number | null;
    peak: number | null;
    points: Array<{ date: string; rating: number }>;
    contests: Array<{ date: string; contestId: string; name: string; rank: number | null; oldRating: number | null; newRating: number | null }>;
  }>;
  solved: {
    totals: Record<string, number | null>;
    series: Record<string, Array<{ date: string; total: number | null; easy: number | null; medium: number | null; hard: number | null }>>;
  };
  topics: { available: boolean; items: ProgressTopic[]; radar: Array<{ tag: string; score: number; solved: number }>; strengths: ProgressTopic[]; leastPracticed: ProgressTopic[] };
  streaks: { combined: { current: number; longest: number }; byPlatform: Record<string, { current: number; longest: number }> };
  deltas: { week: ProgressWindow | null; month: ProgressWindow | null };
  rankings: { status: "ranked" | "unranked" | "hidden"; global: ProgressRanking | null; batch: (ProgressRanking & { label: string | null }) | null };
}

export interface AuthResponse {
  message: string;
  user?: Pick<UserProfile, "id" | "email" | "name">;
}

export interface Group {
  id: number;
  name: string;
  description: string | null;
  code: string;
  createdAt: string;
}

export interface GroupMember {
  id: number;
  role: "ADMIN" | "MEMBER";
  joinedAt: string;
  user: {
    id: number;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
}

export interface Activity {
  id: string;
  type: "solve" | "connection" | "rank_up";
  title: string;
  description: string;
  date: string;
  timestamp: number;
}

export type GoalPeriod = "DAILY" | "WEEKLY";
export type GoalDifficulty = "EASY" | "MEDIUM" | "HARD";
export type GoalInput = { period: GoalPeriod; target: number; platform?: string | null; difficulty?: GoalDifficulty | null };
export type GoalProgress = {
  start: string; end: string; target: number; done: boolean; reason?: string;
} & ({ status: "ok"; current: number } | { status: "unavailable"; current: null });
export type Goal = {
  id: number; period: GoalPeriod; target: number; platform: string | null; difficulty: GoalDifficulty | null; progress: GoalProgress;
};
export type GoalsData = {
  timezone: string; today: string; goals: Goal[];
  freeze: {
    perWeek: number; usedThisWeek: number; weekStart: string; weekEnd: string;
    eligibleDate: string | null; reason: string | null; frozenDays: string[];
  };
};

export type BadgeInfo = { code: string; name: string; description: string; icon: string; category: string };
export type BadgesData = { earned: Array<BadgeInfo & { awardedAt: string }>; locked: BadgeInfo[] };

export type ContestItem = { id: number; platform: string; name: string; startsAt: string; endsAt: string; durationSeconds: number; url: string; status: string };
export type NotificationItem = { id: number; type: string; title: string; body: string; url: string | null; createdAt: string; readAt: string | null };
export type NotificationList = { notifications: NotificationItem[]; nextCursor: number | null; unread: number };
export type NotificationType = "badge.awarded" | "rank.changed" | "contest.reminder" | "contest.finished" | "digest";
export type NotificationPreferences = {
  inApp: boolean; email: boolean; quietStart: number | null; quietEnd: number | null; followedPlatforms: string[];
  reminderMinutes: number[]; types: Partial<Record<NotificationType, boolean>>; weeklyDigest: boolean;
};

export const SESSION_ENDED = "upsprint:session-ended";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    // Only with a body: on a plain GET this header makes browsers ask permission with an extra request first.
    headers: options.body ? { ...options.headers, "Content-Type": "application/json" } : options.headers,
    credentials: "include", // Important for cookies
    cache: "no-store",
  }).catch((error: unknown) => {
    if (options.signal?.aborted) throw error;
    throw new ApiError("Couldn’t reach UpSprint. Check your connection and try again.", 0);
  });

  if (!res.ok) {
    // The session ended somewhere else or expired. AuthProvider listens and signs this tab out.
    if (res.status === 401 && !url.startsWith("/auth/")) window.dispatchEvent(new Event(SESSION_ENDED));
    const errorData = await res.json().catch(() => ({}));
    const message = typeof errorData.message === "string" ? errorData.message.trim() : "";
    const generic = /^(?:internal server error|server error)$/i.test(message);
    throw new ApiError(message && !generic ? message : "Couldn’t complete that request. Try again in a moment.", res.status);
  }

  return res.json();
}

export const api = {
  login: (data: { email: string; password: string }) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  register: (data: { email: string; password: string; name?: string; batch?: string; branch?: string }) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  /** Trade the one-time code from the Google redirect for the httpOnly auth cookie. */
  exchangeOAuthCode: (code: string) =>
    request<AuthResponse>("/auth/exchange", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),

  logout: () =>
    request<{ message: string }>("/auth/logout", {
      method: "POST",
    }),

  getProgress: (userId: number, range: ProgressRange, signal?: AbortSignal) =>
    request<ProgressData>(`/users/${userId}/progress?range=${range}`, { signal }),

  getContests: (platforms: string[], signal?: AbortSignal) =>
    request<{ contests: ContestItem[] }>(`/contests?limit=200${platforms.length ? `&platform=${platforms.join(",")}` : ""}`, { signal }),
  getNotifications: (params: { cursor?: number; limit?: number } = {}, signal?: AbortSignal) =>
    request<NotificationList>(`/notifications?limit=${params.limit ?? 20}${params.cursor ? `&cursor=${params.cursor}` : ""}`, { signal }),
  markNotificationsRead: (body: { all: true } | { ids: number[] }) =>
    request<{ unread: number }>("/notifications/read", { method: "POST", body: JSON.stringify(body) }),
  getNotificationPreferences: (signal?: AbortSignal) => request<NotificationPreferences>("/notifications/preferences", { signal }),
  saveNotificationPreferences: (data: NotificationPreferences) =>
    request<NotificationPreferences>("/notifications/preferences", { method: "PUT", body: JSON.stringify(data) }),

  getBadges: (userId: number, signal?: AbortSignal) => request<BadgesData>(`/users/${userId}/badges`, { signal }),

  getGoals: (signal?: AbortSignal) => request<GoalsData>("/users/me/goals", { signal }),
  createGoal: (data: GoalInput) => request<GoalsData>("/users/me/goals", { method: "POST", body: JSON.stringify(data) }),
  updateGoal: (id: number, target: number) =>
    request<GoalsData>(`/users/me/goals/${id}`, { method: "PATCH", body: JSON.stringify({ target }) }),
  deleteGoal: (id: number) => request<GoalsData>(`/users/me/goals/${id}`, { method: "DELETE" }),
  useStreakFreeze: (date?: string) =>
    request<GoalsData>("/users/me/streak-freeze", { method: "POST", body: JSON.stringify(date ? { date } : {}) }),

  searchPublicCoders: (query: string, signal?: AbortSignal) =>
    request<PublicCoder[]>(`/leaderboard/search?${new URLSearchParams({ q: query })}`, { signal }),

  getTopLeaderboard: (n = 10, signal?: AbortSignal) =>
    request<LeaderboardEntry[]>(`/leaderboard/top/${n}`, { signal }),

  submitCollegeInterest: (data: CollegeInterest) =>
    request<{ message: string }>("/college-interest", { method: "POST", body: JSON.stringify(data) }),

  getLeaderboard: (page = 1, limit = 50, filters?: BoardFilters, signal?: AbortSignal) =>
    getBoardPage("/leaderboard", page, limit, filters, signal),

  getLeetCodeLeaderboard: (page = 1, limit = 50, filters?: BoardFilters, signal?: AbortSignal) =>
    getBoardPage("/leaderboard/leetcode", page, limit, filters, signal),

  getDailyActivityLeaderboard: (page = 1, limit = 50, filters?: BoardFilters, signal?: AbortSignal) =>
    getBoardPage("/leaderboard/daily-activity", page, limit, filters, signal),

  getUserRank: (userId: number, filters?: BoardFilters & { board?: "score" | "streak"; around?: number }) => {
    const params = boardParams(filters);
    if (filters?.board) params.set("board", filters.board);
    if (filters?.around !== undefined) params.set("around", String(filters.around));
    return request<LeaderboardEntry & { around?: LeaderboardEntry[] }>(`/leaderboard/user/${userId}?${params}`);
  },

  getProfile: (signal?: AbortSignal) => request<UserProfile>("/users/me", { signal }),

  advanceOnboarding: (step: number) =>
    request<{ onboardingStep: number }>("/users/onboarding", {
      method: "PATCH",
      body: JSON.stringify({ step }),
    }),

  checkHandle: (platform: string, username: string, signal?: AbortSignal) =>
    request<{ valid: true }>("/users/accounts/check", {
      method: "POST",
      body: JSON.stringify({ platform, username }),
      signal,
    }),

  updateProfile: (data: Partial<UserProfile>) =>
    request<UserProfile>("/users/me", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  updateLeaderboardVisibility: (visibility: "GLOBAL_AND_GROUPS" | "GROUPS_ONLY") =>
    request<UserProfile>("/users/leaderboard-visibility", {
      method: "PATCH",
      body: JSON.stringify({ visibility }),
    }),

  connectAccount: (platform: string, username: string) =>
    request<LinkedAccount>("/users/accounts/connect", {
      method: "POST",
      body: JSON.stringify({ platform, username }),
    }),

  changeAccountHandle: (accountId: number, username: string) =>
    request<LinkedAccount>(`/users/accounts/${accountId}/handle`, {
      method: "PATCH",
      body: JSON.stringify({ username }),
    }),

  createOwnershipChallenge: (accountId: number) =>
    request<OwnershipChallenge>(`/users/accounts/${accountId}/verification/challenge`, { method: "POST" }),

  verifyAccount: (accountId: number) =>
    request<LinkedAccount>(`/users/accounts/${accountId}/verification/confirm`, { method: "POST" }),

  getAccountStatus: (accountId: number, signal?: AbortSignal) =>
    request<LinkedAccount>(`/users/accounts/${accountId}/status`, { signal }),

  disconnectAccount: (accountId: number) =>
    request<{ message: string }>(`/users/accounts/${accountId}`, {
      method: "DELETE",
    }),

  getUserActivity: () =>
    request<Activity[]>("/users/activity"),

  getUserGroups: () => request<Group[]>("/groups/me"),

  createGroup: (name: string, description?: string) =>
    request<Group>("/groups", {
      method: "POST",
      body: JSON.stringify({ name, description }),
    }),

  joinGroup: (code: string) =>
    request<Group>("/groups/join", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  leaveGroup: (groupId: number) =>
    request<{ message: string }>(`/groups/${groupId}/leave`, {
      method: "POST",
    }),

  getGroupMembers: (groupId: number) =>
    request<GroupMember[]>(`/groups/${groupId}/members`),

  getGroupLeaderboard: (groupId: number, page = 1, limit = 50, metric: GroupMetric = "score", signal?: AbortSignal) =>
    request<BoardPage>(`/groups/${groupId}/leaderboard?page=${page}&limit=${limit}&metric=${metric}`, { signal }),

  getMyGroupRank: (groupId: number, metric: GroupMetric) =>
    request<LeaderboardEntry>(`/groups/${groupId}/leaderboard/me?metric=${metric}`),
};
