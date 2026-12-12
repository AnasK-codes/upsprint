import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

const context = new AsyncLocalStorage<{ requestId?: string; jobId?: string; queue?: string }>();

export const getContext = () => context.getStore();

export function withJobContext<T>(data: { requestId?: string; jobId?: string; queue: string }, run: () => T): T {
  return context.run(data, run);
}

export const requestContext: RequestHandler = (req, res, next) => {
  const supplied = req.get("X-Request-Id");
  const requestId = supplied && /^[\w.-]{1,128}$/.test(supplied) ? supplied : randomUUID();
  res.setHeader("X-Request-Id", requestId);
  context.run({ requestId }, next);
};
