import { expect, it, vi } from "vitest";
import { bullConnection, useWorkerTimeouts } from "../src/queues/connection.js";
import { withRetry } from "../src/utils/retry.js";

// On a cold start the first Redis answers can time out. The worker used to exit, taking the API with it.
it("survives a startup step that fails at first", async () => {
  const run = vi.fn().mockRejectedValueOnce(new Error("Command timed out")).mockRejectedValueOnce(new Error("Command timed out")).mockResolvedValue("ok");
  await expect(withRetry("step", run, 6, 1)).resolves.toBe("ok");
  expect(run).toHaveBeenCalledTimes(3);
});

it("gives up after the last attempt, so a lasting fault is not hidden", async () => {
  const run = vi.fn().mockRejectedValue(new Error("down"));
  await expect(withRetry("step", run, 3, 1)).rejects.toThrow("down");
  expect(run).toHaveBeenCalledTimes(3);
});

it("waits longer for Redis in the worker than in the API", () => {
  expect(bullConnection("producer", "redis://localhost:6379")).toMatchObject({ commandTimeout: 2_000 });
  useWorkerTimeouts();
  expect(bullConnection("producer", "redis://localhost:6379")).toMatchObject({ commandTimeout: 30_000 });
});
