import type { RequestHandler } from "express";
import { requestDuration } from "../utils/metrics.js";
import logger from "../utils/logger.js";
import { getContext } from "../utils/requestContext.js";

export const requestMetrics: RequestHandler = (req, res, next) => {
  const finish = requestDuration.startTimer({ method: req.method });
  const requestId = getContext()?.requestId;
  res.once("finish", () => {
    const routePath = req.route?.path;
    // Unmatched requests and middleware rejections share a bounded label.
    const route = typeof routePath === "string" ? `${req.baseUrl}${routePath}` : "unmatched";
    const status = String(res.statusCode);
    const seconds = finish({ route, status });
    if (route === "/metrics" || route === "/healthz" || route === "/readyz") return;
    logger[res.statusCode >= 500 ? "error" : "info"]("HTTP request", {
      requestId, method: req.method, route, status: res.statusCode, durationMs: Math.round(seconds * 1000),
    });
  });
  next();
};
