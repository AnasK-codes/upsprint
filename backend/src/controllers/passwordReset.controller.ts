import { Request, Response } from "express";
import { redeemResetToken, sendResetLink } from "../services/passwordReset.service.js";
import logger from "../utils/logger.js";

/** POST /auth/forgot-password. The answer never says whether the account exists. */
export const forgotPassword = (req: Request, res: Response) => {
  // Not awaited: response time must not depend on whether an email was sent.
  sendResetLink(req.body.email).catch((error) => logger.error("Password reset email failed", { error }));
  res.json({ message: "If an account exists for that email, we've sent a reset link." });
};

/** POST /auth/reset-password */
export const resetPassword = async (req: Request, res: Response) => {
  try {
    if (!await redeemResetToken(req.body.token, req.body.password)) {
      return res.status(400).json({ message: "This reset link is invalid or has expired" });
    }
    res.json({ message: "Password updated. Sign in with your new password." });
  } catch (error) {
    logger.error("Password reset failed", { error });
    res.status(500).json({ message: "Server error" });
  }
};
