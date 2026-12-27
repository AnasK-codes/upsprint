import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app, prisma, registerUser, resetDb } from "./helpers.js";
import { sendEmail } from "../src/notifications/email.js";
import { findOrCreateGoogleUser } from "../src/services/googleUser.service.js";

vi.mock("../src/notifications/email.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/notifications/email.js")>(),
  emailConfigured: () => true,
  sendEmail: vi.fn(async () => {}),
}));

const send = vi.mocked(sendEmail);

// Each test uses its own client address and email so the rate limiters stay out of the way.
let client = 0;
let EMAIL = "";
let ip = "";
beforeAll(() => vi.stubEnv("FRONTEND_URL", "http://localhost:3000"));
afterAll(() => vi.unstubAllEnvs());
beforeEach(async () => {
  await resetDb();
  send.mockClear();
  ip = `10.0.0.${++client}`;
  EMAIL = `reset${client}@example.test`;
});

const forgot = (email: string) => request(app).post("/auth/forgot-password").set("X-Forwarded-For", ip).send({ email });
const reset = (token: string, password = "new-password") =>
  request(app).post("/auth/reset-password").set("X-Forwarded-For", ip).send({ token, password });
const login = (email: string, password: string) =>
  request(app).post("/auth/login").set("X-Forwarded-For", ip).send({ email, password });
const profile = (cookie: string) => request(app).get("/users/me").set("Cookie", cookie);

async function requestToken(email: string) {
  const before = send.mock.calls.length;
  expect((await forgot(email)).status).toBe(200);
  await vi.waitFor(() => expect(send.mock.calls.length).toBe(before + 1));
  return /reset-password#token=([\w-]+)/.exec(send.mock.calls[before][1].text)![1];
}

describe("password reset", () => {
  it("changes the password and signs out existing sessions", async () => {
    const { cookie } = await registerUser(EMAIL);
    expect((await profile(cookie)).status).toBe(200);

    const token = await requestToken(EMAIL);
    expect((await reset(token)).status).toBe(200);

    expect((await profile(cookie)).status).toBe(401);
    expect((await login(EMAIL, "password123")).status).toBe(401);
    const fresh = await login(EMAIL, "new-password");
    expect(fresh.status).toBe(200);
    const newCookie = (fresh.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    expect((await profile(newCookie)).status).toBe(200);
  });

  it("stores only a hash and accepts a link once", async () => {
    await registerUser(EMAIL);
    const token = await requestToken(EMAIL);
    const row = await prisma.passwordResetToken.findFirstOrThrow();
    expect(row.tokenHash).not.toBe(token);
    expect((await reset(token)).status).toBe(200);
    expect((await reset(token, "another-password")).status).toBe(400);
  });

  it("rejects expired and replaced links", async () => {
    await registerUser(EMAIL);
    const older = await requestToken(EMAIL);
    const newer = await requestToken(EMAIL);
    expect((await reset(older)).status).toBe(400);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(newer)).status).toBe(400);
  });

  it("answers the same for an unknown email and sends nothing", async () => {
    await registerUser(EMAIL);
    const unknown = await forgot("nobody@example.test");
    const known = await forgot(EMAIL);
    expect(unknown.body).toEqual(known.body);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0]).toBe(EMAIL);
  });

  it("limits reset emails per address", async () => {
    for (let i = 0; i < 3; i++) expect((await forgot("flood@example.test")).status).toBe(200);
    ip = "10.0.1.1";
    expect((await forgot("FLOOD@example.test")).status).toBe(429);
  });

  it("validates the new password", async () => {
    expect((await reset("anything", "123")).status).toBe(400);
  });
});

describe("first Google sign-in on a password account", () => {
  const google = () => ({ email: EMAIL, googleId: "google-1", name: "Owner", avatarUrl: null });

  it("removes the unverified password and ends its sessions", async () => {
    const { cookie, userId } = await registerUser(EMAIL);
    const user = await findOrCreateGoogleUser(google());
    expect(user.id).toBe(userId);
    expect((await profile(cookie)).status).toBe(401);
    expect((await login(EMAIL, "password123")).status).toBe(401);
  });

  it("leaves a password set through reset alone on later Google sign-ins", async () => {
    await findOrCreateGoogleUser(google());
    expect((await reset(await requestToken(EMAIL))).status).toBe(200);
    await findOrCreateGoogleUser(google());
    expect((await login(EMAIL, "new-password")).status).toBe(200);
  });
});
