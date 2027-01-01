import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp } from "../src/utils/clientIp.js";

const app = express();
app.set("trust proxy", 1);
app.get("/", (req, res) => { res.send(clientIp(req)); });
// What production receives: the visitor in CF-Connecting-IP, a shared Cloudflare edge last in X-Forwarded-For.
const from = (visitor: string) => request(app).get("/").set("X-Forwarded-For", `${visitor}, 172.70.1.1`).set("CF-Connecting-IP", visitor);

afterEach(() => vi.unstubAllEnvs());

describe("clientIp", () => {
  it("tells visitors behind the same Cloudflare edge apart on Render", async () => {
    vi.stubEnv("RENDER", "true");
    expect((await from("203.0.113.1")).text).toBe("203.0.113.1");
    expect((await from("203.0.113.2")).text).toBe("203.0.113.2");
    expect((await request(app).get("/").set("X-Forwarded-For", "203.0.113.3").set("CF-Connecting-IP", "junk")).text).toBe("203.0.113.3");
  });

  it("ignores the header elsewhere, where anyone could set it", async () => {
    vi.stubEnv("RENDER", "");
    expect((await from("203.0.113.1")).text).toBe("172.70.1.1");
  });
});
