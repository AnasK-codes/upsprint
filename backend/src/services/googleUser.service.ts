import prisma from "../config/db.js";
import { forgetSessionVersion } from "./session.service.js";

export async function findOrCreateGoogleUser(profile: {
  email: string; googleId: string; name: string | null; avatarUrl: string | null;
}) {
  const { email, googleId, name, avatarUrl } = profile;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return prisma.user.create({ data: { email, name, avatarUrl, googleId } });
  if (user.googleId) return user;

  // Signup does not verify email addresses, so a password set before Google proved
  // who owns this address may be someone else's. Drop it and end its sessions.
  const linked = await prisma.user.update({
    where: { id: user.id },
    data: { googleId, ...(user.password ? { password: null, sessionVersion: { increment: 1 } } : {}) },
  });
  forgetSessionVersion(user.id);
  return linked;
}
