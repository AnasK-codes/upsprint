import { beforeEach, expect, it, vi } from "vitest";
import request from "supertest";
import { app, createUserWithCookie, ORIGIN, prisma, registerUser, resetDb } from "./helpers.js";
import { fetchLeetCodeProfile } from "../src/services/leetcode.service.js";

vi.mock("../src/services/leetcode.service.js", () => ({ fetchLeetCodeProfile: vi.fn() }));

beforeEach(async () => {
  await resetDb();
  vi.mocked(fetchLeetCodeProfile).mockReset();
});

it("resumes saved steps and never regresses progress when retrying an old step", async () => {
  const { cookie } = await registerUser();
  const progress = async () => (await request(app).get("/users/me").set("Cookie", cookie)).body.onboardingStep;
  const advance = (step: number) => request(app).patch("/users/onboarding")
    .set("Origin", ORIGIN).set("Cookie", cookie).send({ step });

  expect(await progress()).toBe(0);
  expect((await advance(2)).status).toBe(409);
  expect((await advance(8)).status).toBe(400);
  expect((await advance(1)).body).toEqual({ onboardingStep: 1 });
  expect(await progress()).toBe(1);

  for (const step of [2, 3, 4]) {
    expect((await advance(step)).body).toEqual({ onboardingStep: step });
  }

  expect((await advance(2)).body).toEqual({ onboardingStep: 4 });
  expect(await progress()).toBe(4);
  expect((await request(app).patch("/users/onboarding").set("Origin", ORIGIN).send({ step: 1 })).status).toBe(401);
});

it("checks a platform handle without linking it, queuing a sync, or returning platform data", async () => {
  const { cookie } = await createUserWithCookie();
  const check = (username: string) => request(app).post("/users/accounts/check")
    .set("Origin", ORIGIN).set("Cookie", cookie).send({ platform: "leetcode", username });
  vi.mocked(fetchLeetCodeProfile).mockResolvedValueOnce({
    username: "student", totalSolved: 15, easySolved: 10, mediumSolved: 5, hardSolved: 0,
    rating: 0, globalRanking: 0, submissionCalendar: {}, raw: {},
  });

  expect((await check("student")).body).toEqual({ valid: true });
  vi.mocked(fetchLeetCodeProfile).mockRejectedValueOnce(new Error("User not found"));
  expect((await check("missing")).status).toBe(400);
  vi.mocked(fetchLeetCodeProfile).mockRejectedValueOnce(new Error("upstream timeout"));
  expect((await check("student")).status).toBe(503);
  expect(await prisma.linkedAccount.count()).toBe(0);
  expect(await prisma.accountQueueTask.count()).toBe(0);
});
