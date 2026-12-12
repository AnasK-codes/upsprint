import { expect, it, vi } from "vitest";
import { fetchCodeforcesActivity } from "../src/services/codeforcesActivity.js";
import { fetchCodeforcesSubmissions } from "../src/services/codeforces.service.js";

vi.mock("../src/services/codeforces.service.js", () => ({ fetchCodeforcesSubmissions: vi.fn() }));

const submission = (id: number, verdict?: string) => ({
  id, verdict, creationTimeSeconds: 1769904000,
  problem: { contestId: id, index: "A", name: "Sample", tags: ["math", "math"] },
});

it("paginates until its watermark without skipping pending verdicts or double-counting pages", async () => {
  const mock = vi.mocked(fetchCodeforcesSubmissions);
  mock.mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => submission(201 - i, i === 20 ? "TESTING" : "OK")))
    .mockResolvedValueOnce([submission(102, "OK"), submission(101, "OK"), submission(100, "OK")]);
  const sync = await fetchCodeforcesActivity("handle", 100n);
  expect(mock.mock.calls).toEqual([["handle", 1, 100], ["handle", 101, 100]]);
  expect(sync.watermark).toBe(180n);
  expect(sync.accepted).toHaveLength(100);
  expect(sync.accepted[0].tags).toEqual(["math"]);
});
