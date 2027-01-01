import { isIP } from "node:net";
import type { Request } from "express";

/**
 * The visitor's address. On Render every request arrives through Cloudflare and Render's own proxy, so
 * `req.ip` is a shared edge address and strangers would share one rate limit. Cloudflare puts the real
 * address in CF-Connecting-IP and rejects requests that try to set it. Elsewhere the header could be
 * forged, so it is only read on Render, which always sets RENDER=true.
 */
export function clientIp(req: Request): string {
  const header = process.env.RENDER === "true" ? req.get("cf-connecting-ip") : undefined;
  return header && isIP(header) ? header : req.ip ?? "unknown";
}
