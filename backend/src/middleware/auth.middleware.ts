import { Request, Response, NextFunction } from "express";
import { readSession } from "../services/session.service.js";

export interface AuthRequest extends Request {
  userId?: number;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  // The JWT lives only in the httpOnly cookie.
  const token: string = req.cookies?.token || "";

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  let session;
  try {
    session = await readSession(token);
  } catch {
    // "Could not check" is not "signed out": a 401 here would sign people out during a database blip.
    return res.status(503).json({ message: "Service unavailable. Try again shortly." });
  }
  if (!session) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  req.userId = session.userId;
  // Answers to a signed-in user must not be stored by browsers or proxies. Routes may override this.
  res.set("Cache-Control", "private, no-store");
  next();
};

/** Sets req.userId when a valid cookie is present, and carries on anonymously otherwise. */
export const optionalAuthenticate = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token: string = req.cookies?.token || "";
  // An expired or revoked cookie on a public page behaves like a signed-out visitor.
  if (token) req.userId = (await readSession(token).catch(() => null))?.userId;
  next();
};
