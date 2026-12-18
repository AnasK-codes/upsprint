import { afterEach, describe, expect, it } from "vitest";
import { allowedOrigins, primaryFrontendUrl } from "../src/utils/origins.js";

const saved = { url: process.env.FRONTEND_URL, env: process.env.NODE_ENV };
afterEach(() => {
  process.env.FRONTEND_URL = saved.url;
  process.env.NODE_ENV = saved.env;
});

describe("allowed origins", () => {
  it("keeps local dev working when FRONTEND_URL points at a deployment", () => {
    process.env.NODE_ENV = "development";
    process.env.FRONTEND_URL = "https://upsprint.vercel.app/";
    expect(allowedOrigins()).toEqual(expect.arrayContaining(["https://upsprint.vercel.app", "http://localhost:3000"]));
  });

  it("allows only the configured origins in production", () => {
    process.env.NODE_ENV = "production";
    process.env.FRONTEND_URL = "https://upsprint.vercel.app, https://www.example.com";
    expect(allowedOrigins()).toEqual(["https://upsprint.vercel.app", "https://www.example.com"]);
  });

  it("redirects OAuth to the first configured frontend", () => {
    process.env.FRONTEND_URL = "https://upsprint.vercel.app, https://www.example.com";
    expect(primaryFrontendUrl()).toBe("https://upsprint.vercel.app");
  });
});
