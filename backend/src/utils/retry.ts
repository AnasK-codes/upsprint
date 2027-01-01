import { setTimeout as wait } from "node:timers/promises";
import logger from "./logger.js";

/** For startup steps: a slow cold start must not take the process down. Throws after the last attempt. */
export async function withRetry<T>(step: string, run: () => Promise<T>, attempts = 6, delayMs = 2_000): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= attempts) throw error;
      logger.warn("Startup step failed, retrying", { step, attempt, error });
      await wait(delayMs * attempt);
    }
  }
}
