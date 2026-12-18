import prisma from "../config/db.js";
import type { EventEnvelope } from "../events/schemas.js";
import { notify } from "./service.js";
import { syncUserReminders } from "./reminders.js";

const TOP_N = 10;
const FRESH_CONTEST_MS = 3 * 86_400_000;

type RankChange = { board: string; before: number | null; after: number | null };

/**
 * Only changes a person would care about: entering the global top 10, or falling behind in a
 * group. Small shuffles and gains are not announced.
 */
export function rankMessage(change: RankChange, groupName?: string | null): { title: string; body: string } | null {
  const { board, before, after } = change;
  if (board === "global") {
    if (after !== null && after <= TOP_N && (before === null || before > TOP_N)) {
      return { title: `You’re in the global top ${TOP_N}`, body: `You moved to rank ${after} on the global leaderboard.` };
    }
    return null;
  }
  if (board.startsWith("group:") && board.endsWith(":score") && before !== null && after !== null && after > before) {
    return { title: `You were overtaken in ${groupName ?? "your group"}`, body: `You dropped from rank ${before} to ${after}.` };
  }
  return null;
}

/** Turns domain events into notifications. dedupeKey carries the eventId, so redelivery never repeats one. */
export async function handleNotification(event: EventEnvelope) {
  const key = `event:${event.eventId}`;
  switch (event.type) {
    case "badge.awarded":
      await notify(event.userId, { type: "badge.awarded", title: `You earned ${event.payload.badgeName}`, body: "A new badge is on your profile.", url: "/profile", dedupeKey: key, data: { code: event.payload.badgeCode } });
      break;
    case "rank.changed": {
      const groupId = /^group:(\d+):score$/.exec(event.payload.board)?.[1];
      const group = groupId ? await prisma.group.findUnique({ where: { id: Number(groupId) }, select: { name: true } }) : null;
      const message = rankMessage(event.payload, group?.name);
      if (message) await notify(event.userId, { type: "rank.changed", ...message, url: "/leaderboard", dedupeKey: key });
      break;
    }
    case "contest.finished": {
      const { oldRating, newRating, contestName, platform, date } = event.payload;
      if (oldRating === null || newRating === null || Date.now() - Date.parse(date) > FRESH_CONTEST_MS) break;
      const delta = newRating - oldRating;
      await notify(event.userId, {
        type: "contest.finished", title: `${delta >= 0 ? "+" : ""}${delta} rating on ${platform}`,
        body: `${contestName}: ${oldRating} to ${newRating}.`, url: "/dashboard", dedupeKey: key, data: { delta },
      });
      break;
    }
    case "account.linked":
      await syncUserReminders(event.userId);
      break;
    default:
      break;
  }
}
