import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { generateInviteCode } from "../utils/inviteCode.js";
import { queueLeaderboardProjection, publishSoon } from "../queues/accountTasks.js";
import { LeaderboardService } from "../leaderboard/service.js";
import type { GroupMetric } from "../leaderboard/boards.js";

export async function getUserGroups(userId: number) {
  return prisma.groupMember.findMany({
    where: { userId },
    include: {
      group: true,
    },
  });
}

const MAX_CODE_ATTEMPTS = 5;

export async function createGroup(userId: number, name: string, description?: string) {
  // Codes are random; on the (rare) unique-constraint collision, retry with a new one.
  // The retry wraps the whole transaction because a failed statement aborts it in Postgres.
  for (let attempt = 1; ; attempt++) {
    try {
      const { group, task } = await prisma.$transaction(async (tx) => {
        const group = await tx.group.create({
          data: { name, description, code: generateInviteCode() },
        });

        await tx.groupMember.create({
          data: { userId, groupId: group.id, role: "ADMIN" },
        });

        return { group, task: await queueLeaderboardProjection(tx, userId) };
      });
      if (task) void publishSoon(task);
      return group;
    } catch (err) {
      const collision =
        err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!collision || attempt >= MAX_CODE_ATTEMPTS) throw err;
    }
  }
}

export async function joinGroup(userId: number, code: string) {
  const { member, task } = await prisma.$transaction(async (tx) => {
    const [group] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Group" WHERE code IN (${code}, ${code.toUpperCase()}) ORDER BY code = ${code} DESC LIMIT 1 FOR UPDATE
    `;
    if (!group) throw new Error("Group not found");
    const existing = await tx.groupMember.findUnique({ where: { userId_groupId: { userId, groupId: group.id } } });
    if (existing) throw new Error("Already a member");
    const member = await tx.groupMember.create({
      data: { userId, groupId: group.id, role: "MEMBER" }, include: { group: true },
    });
    return { member, task: await queueLeaderboardProjection(tx, userId) };
  });
  if (task) void publishSoon(task);
  return member;
}

export async function leaveGroup(userId: number, groupId: number) {
  const { left, task } = await prisma.$transaction(async (tx) => {
    // Serialize concurrent departures before deciding who should be the next admin.
    await tx.$queryRaw`SELECT id FROM "Group" WHERE id = ${groupId} FOR UPDATE`;
    const left = await tx.groupMember.findUnique({ where: { userId_groupId: { userId, groupId } } });
    if (!left) return { left: null, task: undefined };
    await tx.groupMember.delete({ where: { id: left.id } });
    if (left.role === "ADMIN") {
      const remainingAdmins = await tx.groupMember.count({ where: { groupId, role: "ADMIN" } });
      if (remainingAdmins === 0) {
        const oldest = await tx.groupMember.findFirst({
          where: { groupId },
          orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
        });
        if (oldest) {
          await tx.groupMember.update({ where: { id: oldest.id }, data: { role: "ADMIN" } });
        } else {
          await tx.group.delete({ where: { id: groupId } });
        }
      }
    }
    return { left, task: await queueLeaderboardProjection(tx, userId) };
  });
  if (task) void publishSoon(task);
  return left;
}

export async function getGroupMembers(groupId: number) {
  return prisma.groupMember.findMany({
    where: { groupId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: { joinedAt: "asc" },
  });
}

export async function getGroupLeaderboard(groupId: number, page = 1, limit = 50, metric: GroupMetric = "score") {
  return (await LeaderboardService.getPage({ kind: "group", groupId, metric }, page, limit)).data;
}
