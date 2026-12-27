import crypto from "crypto";
import bcrypt from "bcrypt";
import prisma from "../config/db.js";
import { emailConfigured, escapeHtml, sendEmail } from "../notifications/email.js";
import logger from "../utils/logger.js";
import { primaryFrontendUrl } from "../utils/origins.js";
import { forgetSessionVersion } from "./session.service.js";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

function resetMessage(link: string) {
  const intro = "Someone asked to reset the password for your UpSprint account. The link works once and expires in 30 minutes.";
  const ignore = "If this wasn't you, ignore this email. Your password has not changed.";
  return {
    subject: "Reset your UpSprint password",
    text: `${intro}\n\n${link}\n\n${ignore}\n`,
    html: `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#2b1710;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">Reset your password</h1>
<p style="font-size:15px;line-height:1.5">${escapeHtml(intro)}</p>
<p><a href="${escapeHtml(link)}" style="background:#2b1710;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Set a new password</a></p>
<p style="font-size:12px;color:#7a6358">${escapeHtml(ignore)}</p>
</body></html>`,
  };
}

/** Emails a reset link if the address has an account. A newer link replaces older ones. */
export async function sendResetLink(email: string): Promise<void> {
  if (!emailConfigured()) {
    logger.warn("Password reset requested, but email is not configured");
    return;
  }
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!user) return;

  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { OR: [{ userId: user.id }, { expiresAt: { lt: new Date() } }] } }),
    prisma.passwordResetToken.create({
      data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ]);
  // After "#", so the token is never sent to a web server or written to its logs.
  const link = new URL("/reset-password", primaryFrontendUrl());
  link.hash = `token=${token}`;
  await sendEmail(user.email, resetMessage(link.toString()));
}

/** Sets the new password and signs out every session. False if the link is unknown, used or expired. */
export async function redeemResetToken(token: string, password: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const passwordHash = await bcrypt.hash(password, 10);
  const userId = await prisma.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!row) return null;
    // Deleting is the claim: of two concurrent requests, only one removes the row.
    const { count } = await tx.passwordResetToken.deleteMany({ where: { tokenHash, expiresAt: { gt: new Date() } } });
    if (count !== 1) return null;
    await tx.user.update({ where: { id: row.userId }, data: { password: passwordHash, sessionVersion: { increment: 1 } } });
    await tx.oAuthCode.deleteMany({ where: { userId: row.userId } });
    return row.userId;
  });
  if (userId === null) return false;
  forgetSessionVersion(userId);
  return true;
}
