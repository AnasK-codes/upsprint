import prisma from "../config/db.js";
import { isPlatform } from "../platforms/index.js";

export const NOTIFICATION_TYPES = ["badge.awarded", "rank.changed", "contest.reminder", "contest.finished", "digest"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export const REMINDER_CHOICES = [10, 30, 60, 180, 1440] as const;

export type Preferences = {
  inApp: boolean; email: boolean; quietStart: number | null; quietEnd: number | null;
  followedPlatforms: string[]; reminderMinutes: number[]; types: Partial<Record<NotificationType, boolean>>; weeklyDigest: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  inApp: true, email: false, quietStart: null, quietEnd: null, followedPlatforms: [], reminderMinutes: [60], types: {}, weeklyDigest: false,
};

export async function getPreferences(userId: number): Promise<Preferences> {
  const row = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!row) return DEFAULT_PREFERENCES;
  return {
    inApp: row.inApp, email: row.email, quietStart: row.quietStart, quietEnd: row.quietEnd,
    followedPlatforms: row.followedPlatforms.filter(isPlatform), reminderMinutes: row.reminderMinutes,
    types: row.types as Preferences["types"], weeklyDigest: row.weeklyDigest,
  };
}

export const typeEnabled = (prefs: Preferences, type: NotificationType) => prefs.types[type] !== false;

/** True when `now` falls in the user's quiet window. The window may cross midnight. */
export function inQuietHours(now: Date, timezone: string, start: number | null, end: number | null) {
  if (start === null || end === null || start === end) return false;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const minute = Number(parts.find((p) => p.type === "hour")?.value) * 60 + Number(parts.find((p) => p.type === "minute")?.value);
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}
