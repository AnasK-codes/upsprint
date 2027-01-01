import { isTimezone } from "../utils/activityDays.js";
import { z } from "zod";
import { VALID_BRANCHES, VALID_PLATFORMS } from "../utils/constants.js";
import { RANKED_PLATFORMS } from "../platforms/types.js";

// ---- shared pieces -------------------------------------------------------

const batchYear = z.string().regex(/^\d{4}$/, "Invalid batch year");
const branch = z.string().refine((b) => VALID_BRANCHES.includes(b), "Invalid branch");
/** Ids are 32-bit in the database; anything larger would fail inside the query. */
const MAX_ID = 2_147_483_647;
const positiveInt = z.coerce.number().int().positive().max(MAX_ID);

// ---- auth ----------------------------------------------------------------

export const registerBody = z.object({
  email: z
    .string({ error: "Email and Password required" })
    .trim()
    .min(1, "Email and Password required")
    .max(254)
    .pipe(z.email("Invalid email address")),
  password: z
    .string({ error: "Email and Password required" })
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password must be at most 72 characters"),
  name: z.string().trim().min(1).max(100).nullish(),
  batch: z.preprocess((v) => (typeof v === "number" ? String(v) : v), batchYear.nullish()),
  branch: branch.nullish(),
});

export const loginBody = z.object({
  email: z.string({ error: "Email and password required" }).trim().min(1, "Email and password required").max(254),
  password: z.string({ error: "Email and password required" }).min(1, "Email and password required").max(128),
});

export const forgotPasswordBody = z.object({
  email: z.string({ error: "Email is required" }).trim().min(1, "Email is required").max(254),
});

export const resetPasswordBody = z.object({
  token: z.string({ error: "Reset link is invalid" }).min(1, "Reset link is invalid").max(200),
  password: registerBody.shape.password,
});

export const exchangeBody = z.object({
  code: z.string({ error: "Code is required" }).min(1, "Code is required").max(200),
});


// ---- users ---------------------------------------------------------------

export const updateProfileBody = z.object({
  timezone: z.string().trim().max(80).refine(isTimezone, "Use an IANA timezone such as Asia/Kolkata").optional(),
  name: z.string().trim().min(1).max(100).optional(),
  batch: batchYear.nullish(),
  branch: branch.nullish(),
  avatarUrl: z.url({ protocol: /^https$/, error: "Use an https:// image address" }).max(2048).nullish(),
});

export const onboardingBody = z.object({ step: z.number().int().min(1).max(4) });

export const visibilityBody = z.object({
  visibility: z.enum(["GLOBAL_AND_GROUPS", "GROUPS_ONLY"], { error: "Invalid visibility option" }),
});

const codingHandle = z.string({ error: "Platform and username are required" }).trim()
  .min(1, "Platform and username are required").max(100)
  .regex(/^[a-z0-9_][a-z0-9_.-]*$/i, "Invalid coding handle");

export const changeAccountHandleBody = z.object({ username: codingHandle });

export const connectAccountBody = z.object({
  platform: z
    .string({ error: "Platform and username are required" })
    .min(1, "Platform and username are required")
    .refine((p) => VALID_PLATFORMS.includes(p.toLowerCase()), "Invalid platform"),
  username: codingHandle,
});

export const idParams = z.object({ id: positiveInt });
export const goalBody = z.object({
  period: z.enum(["DAILY", "WEEKLY"]),
  target: z.number({ error: "Set a target between 1 and 500" }).int("Set a whole-number target").min(1, "Set a target between 1 and 500").max(500, "Set a target between 1 and 500"),
  platform: z.enum(RANKED_PLATFORMS).nullish(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).nullish(),
});
export const goalTargetBody = goalBody.pick({ target: true });
export const streakFreezeBody = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-03-02").optional() });
export const progressQuery = z.object({ range: z.enum(["30d", "90d", "1y", "all"]).default("90d") });
export const accountIdParams = z.object({ accountId: positiveInt });
export const groupIdParams = z.object({ groupId: positiveInt });
export const userIdParams = z.object({ userId: positiveInt });
export const topNParams = z.object({ n: z.coerce.number().int().min(1).transform((n) => Math.min(100, n)) });

// ---- groups --------------------------------------------------------------

export const createGroupBody = z.object({
  name: z
    .string({ error: "Group name is required" })
    .trim()
    .min(1, "Group name is required")
    .min(3, "Name must be between 3 and 50 characters")
    .max(50, "Name must be between 3 and 50 characters"),
  description: z.string().max(200, "Description too long (max 200 chars)").nullish(),
});

export const joinGroupBody = z.object({
  code: z.string({ error: "Invite code is required" }).trim().min(1, "Invite code is required").max(50),
});

export const GROUP_METRICS = [
  "score",
  "activity_7d",
  "activity_today",
  "leetcode_streak",
  "total_solved",
  "contest_rating",
] as const;

// ---- pagination / filters (query) ----------------------------------------

const page = z.coerce.number().int().min(1).max(1_000_000).default(1);
const limit = z.coerce.number().int().min(1).transform((n) => Math.min(100, n)).default(50);

export const paginationQuery = z.object({ page, limit });

const cursor = z.string().max(512).optional();

export const groupLeaderboardQuery = z.object({
  cursor,
  page,
  limit,
  metric: z.enum(GROUP_METRICS).default("score"),
});

export const leaderboardFiltersQuery = z.object({
  cursor,
  around: z.coerce.number().int().min(0).max(50).optional(),
  board: z.enum(["score", "streak"]).default("score"),
  page,
  limit,
  batch: z
    .string()
    .refine((b) => b === "All" || /^\d{4}$/.test(b), "Invalid batch year")
    .optional(),
  branch: z
    .string()
    .refine((b) => b === "All" || VALID_BRANCHES.includes(b), "Invalid branch")
    .optional(),
  platform: z
    .string()
    .refine((p) => p.toLowerCase() === "all" || VALID_PLATFORMS.includes(p.toLowerCase()), "Invalid platform")
    .optional(),
});


export const leaderboardSearchQuery = z.object({
  q: z.string().trim().max(80).refine((value) => value.replace(/^@/, "").trim().length >= 2,
    "Enter at least two characters to search"),
});

export const collegeInterestBody = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).pipe(z.email()).transform((value) => value.toLowerCase()),
  college: z.string().trim().min(2).max(160),
  message: z.string().trim().max(1000).optional(),
});

const csv = (value: unknown) => (typeof value === "string" ? value.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean) : value);
const platformEnum = z.enum(RANKED_PLATFORMS);
export const contestsQuery = z.object({
  platform: z.preprocess(csv, z.array(platformEnum).max(5).optional()),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  status: z.enum(["upcoming", "all"]).default("upcoming"),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
export const notificationsQuery = z.object({
  unread: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  cursor: positiveInt.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const markReadBody = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ ids: z.array(z.number().int().positive().max(MAX_ID)).min(1).max(100) }),
]);
const minuteOfDay = z.number().int().min(0).max(1439);
export const preferencesBody = z.object({
  inApp: z.boolean(), email: z.boolean(),
  quietStart: minuteOfDay.nullable(), quietEnd: minuteOfDay.nullable(),
  followedPlatforms: z.array(platformEnum).max(5).refine((list) => new Set(list).size === list.length, "Each platform once"),
  reminderMinutes: z.array(z.union([z.literal(10), z.literal(30), z.literal(60), z.literal(180), z.literal(1440)])).min(1, "Pick at least one reminder time").max(5)
    .refine((list) => new Set(list).size === list.length, "Each reminder time once"),
  types: z.partialRecord(z.enum(["badge.awarded", "rank.changed", "contest.reminder", "contest.finished", "digest"]), z.boolean()),
  weeklyDigest: z.boolean(),
}).refine((value) => (value.quietStart === null) === (value.quietEnd === null), { message: "Set both quiet hours or neither", path: ["quietStart"] });
