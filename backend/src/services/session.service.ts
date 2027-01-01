import jwt from "jsonwebtoken";
import { LRUCache } from "lru-cache";
import prisma from "../config/db.js";
import logger from "../utils/logger.js";

// The version is read on every signed-in request, so keep it briefly in memory.
// A reset clears this process's entry at once; other replicas follow within the TTL.
const versions = new LRUCache<number, number>({ max: 10_000, ttl: 10_000 });

export const forgetSessionVersion = (userId: number) => void versions.delete(userId);
export const clearSessionCache = () => versions.clear();

async function currentVersion(userId: number): Promise<number | null> {
  const cached = versions.get(userId);
  if (cached !== undefined) return cached;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) return null;
  versions.set(userId, user.sessionVersion);
  return user.sessionVersion;
}

/** The signed-in user behind a session token, or null if it is invalid, expired or revoked. Throws if that cannot be checked. */
export async function readSession(token: string): Promise<{ userId: number; expires: number } | null> {
  let claims: string | jwt.JwtPayload;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET!);
  } catch {
    return null;
  }
  if (typeof claims === "string" || typeof claims.userId !== "number") return null;
  try {
    // Tokens issued before versions existed carry none and count as version 0.
    if (await currentVersion(claims.userId) !== (claims.v ?? 0)) return null;
  } catch (error) {
    logger.error("Session lookup failed", { error });
    throw error;
  }
  return { userId: claims.userId, expires: (claims.exp ?? 0) * 1000 };
}
