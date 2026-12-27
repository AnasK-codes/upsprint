import crypto from "crypto";
import bcrypt from "bcrypt";
import prisma from "../config/db.js";
import { emailConfigured, sendEmail } from "../notifications/email.js";
import { brandedHtml } from "../notifications/layout.js";
import logger from "../utils/logger.js";
import { primaryFrontendUrl } from "../utils/origins.js";
import { forgetSessionVersion } from "./session.service.js";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export function resetMessage(link: string) {
  const siteUrl = primaryFrontendUrl();
  const title = "Reset your password";
  const body = "Someone asked to reset the password for your UpSprint account. The link works once and expires in 30 minutes.";
  const note = "If this wasn't you, ignore this email. Your password has not changed.";
  const footer = "You received this because a password reset was requested for this address.";
  return {
    subject: "Reset your UpSprint password",
    text: `${title}\n\n${body}\n\n${link}\n\n${note}\n\n${footer}\nUpSprint: ${siteUrl}\n`,
    html: brandedHtml({ siteUrl, preview: "Your link to set a new password. It expires in 30 minutes.", title, body, action: { label: "Set a new password", url: link }, note, footer, art: "lock-shield.png" }),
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
