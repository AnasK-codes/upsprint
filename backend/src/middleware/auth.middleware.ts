import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  userId?: number;
}

export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  // The JWT lives only in the httpOnly cookie.
  const token: string = req.cookies?.token || "";

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: number;
    };

    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

/** Sets req.userId when a valid cookie is present, and carries on anonymously otherwise. */
export const optionalAuthenticate = (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token: string = req.cookies?.token || "";
  if (token) {
    try {
      req.userId = (jwt.verify(token, process.env.JWT_SECRET!) as { userId: number }).userId;
    } catch {
      // An expired cookie on a public page behaves like a signed-out visitor.
    }
  }
  next();
};
