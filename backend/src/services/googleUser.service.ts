import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { findUserByEmail } from "./userEmail.js";
import { forgetSessionVersion } from "./session.service.js";

type GoogleProfile = { email: string; googleId: string; name: string | null; avatarUrl: string | null };

/** Google's own id comes first: it never changes, while the address on a Google account can. */
export async function findOrCreateGoogleUser(profile: GoogleProfile) {
  const { googleId, name, avatarUrl } = profile;
  const known = await prisma.user.findUnique({ where: { googleId } });
  if (known) return known;

  const user = await findUserByEmail(profile.email);
  if (!user) {
    try {
      return await prisma.user.create({ data: { email: profile.email.toLowerCase(), name, avatarUrl, googleId } });
    } catch (error) {
      // A double click can run two first sign-ins at once; the loser uses the winner's account.
      const raced = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
        ? await prisma.user.findUnique({ where: { googleId } }) : null;
      if (raced) return raced;
      throw error;
    }
  }
  // Another request created the account between the two lookups.
  if (user.googleId === googleId) return user;
  // An address can be reissued to someone else, so a second Google account never inherits the first one's data.
  if (user.googleId) throw new Error("This email belongs to an account linked to a different Google account");

  // Signup does not verify email addresses, so a password set before Google proved
  // who owns this address may be someone else's. Drop it and end its sessions.
  const linked = await prisma.user.update({
    where: { id: user.id },
    data: { googleId, ...(user.password ? { password: null, sessionVersion: { increment: 1 } } : {}) },
  });
  forgetSessionVersion(user.id);
  return linked;
}
