import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { backboneEnabled, emitEvent } from "../events/outbox.js";
import { refreshUserActivity } from "../jobs/activityProjection.js";
import { lockLeaderboard, refreshLeaderboardScore } from "../jobs/refreshLeaderboard.js";
import { isPlatform } from "../platforms/index.js";
import { normalizeHandle, ownershipProviders } from "../platforms/ownership.js";
import { getContext } from "../utils/requestContext.js";
import { publishSoon, queueLeaderboardProjection } from "../queues/accountTasks.js";
import { isPermanentError } from "../queues/errors.js";

const CHALLENGE_TTL_MS = 15 * 60_000;
const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

export const accountStatusSelect = {
  id: true, platform: true, username: true, syncStatus: true, lastSyncedAt: true, lastError: true, activitySupported: true,
  verifiedAt: true, verificationGraceUntil: true,
} as const;

export class AccountOwnershipError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function activeAccount(userId: number, id: number) {
  const account = await prisma.linkedAccount.findFirst({ where: { userId, id, archivedAt: null } });
  if (!account) throw new AccountOwnershipError(404, "Account not found");
  if (!isPlatform(account.platform)) throw new AccountOwnershipError(400, "Invalid platform");
  return { account, provider: ownershipProviders[account.platform] };
}

export async function createOwnershipChallenge(userId: number, id: number) {
  const { account, provider } = await activeAccount(userId, id);
  const code = `US${randomBytes(10).toString("hex")}`;
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);
  const issued = await prisma.linkedAccount.updateMany({
    where: { id, userId, username: account.username, archivedAt: null, verifiedAt: null },
    data: { verificationCodeHash: hashCode(code), verificationExpiresAt: expiresAt },
  });
  if (!issued.count) throw new AccountOwnershipError(409, "This account no longer needs this verification challenge");
  return { code, expiresAt, field: provider.field, settingsUrl: provider.settingsUrl };
}

export async function refreshOwnershipRanks(tx: Prisma.TransactionClient, userId: number) {
  await refreshUserActivity(tx, userId);
  // SQL API ranks use a window over these per-user scores. The scheduled rebuild
  // refreshes the legacy stored rank column.
  await refreshLeaderboardScore(tx, userId);
  if (!process.env.REDIS_URL && !backboneEnabled()) return;
  await tx.user.update({ where: { id: userId }, data: { ownershipProjection: randomUUID() } });
  return queueLeaderboardProjection(tx, userId);
}

function staleChallenge() {
  return new AccountOwnershipError(409, "This verification code expired or changed. Get a new code and try again.");
}

export async function verifyOwnershipChallenge(userId: number, id: number) {
  const { account, provider } = await activeAccount(userId, id);
  if (account.verifiedAt) {
    return prisma.linkedAccount.findFirstOrThrow({ where: { id, userId, archivedAt: null }, select: accountStatusSelect });
  }
  const { verificationCodeHash, verificationExpiresAt } = account;
  if (!verificationCodeHash || !verificationExpiresAt || verificationExpiresAt.getTime() <= Date.now()) {
    throw staleChallenge();
  }

  let profile;
  try {
    profile = await provider.readProfile(account.username);
  } catch (error) {
    if (!isPermanentError(error)) throw new AccountOwnershipError(503, "Platform unavailable. Try again shortly.");
  }
  if (!profile || typeof profile.handle !== "string" || typeof profile.field !== "string" ||
      normalizeHandle(profile.handle) !== normalizeHandle(account.username) ||
      hashCode(profile.field.trim()) !== verificationCodeHash) {
    throw new AccountOwnershipError(422, `Verification code not found in your public ${provider.field}. Save it and try again.`);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockLeaderboard(tx, userId);
      const [current] = await tx.$queryRaw<Array<{ verifiedAt: Date | null }>>`
        SELECT "verifiedAt" FROM "LinkedAccount"
        WHERE id = ${id} AND "userId" = ${userId} AND "archivedAt" IS NULL FOR UPDATE
      `;
      if (current?.verifiedAt) {
        return { account: await tx.linkedAccount.findUniqueOrThrow({ where: { id }, select: accountStatusSelect }) };
      }
      const now = new Date();
      const verified = await tx.linkedAccount.updateMany({
        where: {
          id, userId, platform: account.platform, username: account.username, archivedAt: null,
          verifiedAt: null, verificationCodeHash, verificationExpiresAt: { gt: now },
        },
        data: {
          verifiedAt: now, verificationGraceUntil: null, verificationCodeHash: null, verificationExpiresAt: null,
        },
      });
      if (!verified.count) throw staleChallenge();
      if (backboneEnabled()) await emitEvent(tx, "account.linked", userId, { accountId: id, platform: account.platform });
      return {
        account: await tx.linkedAccount.findUniqueOrThrow({ where: { id }, select: accountStatusSelect }),
        task: await refreshOwnershipRanks(tx, userId),
        // Syncing starts only once ownership is verified.
        sync: await tx.accountQueueTask.create({
          data: { userId, accountId: id, platform: account.platform, requestId: getContext()?.requestId },
        }),
      };
    });
    if (result.task) await publishSoon(result.task);
    if (result.sync) await publishSoon(result.sync);
    return result.account;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AccountOwnershipError(409, "This platform handle is already verified by another account");
    }
    throw error;
  }
}
