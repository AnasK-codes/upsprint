import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { buildIcs } from "../src/contests/ics.js";
import { defaultSources, parseCodeChef, parseCodeforces, parseLeetCode, type ContestInfo, type ContestSource } from "../src/contests/sources.js";
import { syncContests } from "../src/contests/sync.js";
import { app, prisma, resetDb } from "./helpers.js";

beforeEach(resetDb);

const NOW = new Date("2026-03-01T12:00:00Z");
const hours = (n: number) => new Date(NOW.getTime() + n * 3_600_000);
const info = (platform: string, id: string, startsAt: Date, name = `${platform} ${id}`): ContestInfo =>
  ({ platform, externalId: id, name, startsAt, durationSeconds: 7200, url: `https://example.test/${platform}/${id}` });
const source = (platform: string, complete: boolean, list: () => ContestInfo[] | Error): ContestSource => ({
  platform, complete, fetch: async () => { const value = list(); if (value instanceof Error) throw value; return value; },
});

describe("parsers", () => {
  it("reads Codeforces upcoming contests and skips finished and malformed rows", () => {
    const parsed = parseCodeforces({ status: "OK", result: [
      { id: 2100, name: "Round 1", phase: "BEFORE", startTimeSeconds: 1_800_000_000, durationSeconds: 7200 },
      { id: 2099, name: "Old", phase: "FINISHED", startTimeSeconds: 1_700_000_000, durationSeconds: 7200 },
      { id: 2101, name: "", phase: "BEFORE", startTimeSeconds: 1_800_000_000, durationSeconds: 7200 },
      { id: 2102, name: "No start", phase: "BEFORE", durationSeconds: 7200 }, "junk", null,
    ] });
    expect(parsed).toEqual([{ platform: "codeforces", externalId: "2100", name: "Round 1", startsAt: new Date(1_800_000_000_000), durationSeconds: 7200, url: "https://codeforces.com/contests/2100" }]);
    expect(() => parseCodeforces({ status: "FAILED", comment: "down" })).toThrow();
    expect(() => parseCodeforces("<html>")).toThrow();
  });
  it("reads LeetCode and CodeChef responses", () => {
    expect(parseLeetCode({ data: { topTwoContests: [
      { title: "Weekly Contest 500", titleSlug: "weekly-contest-500", startTime: 1_800_000_000, duration: 5400 }, { title: "x" },
    ] } })).toEqual([{ platform: "leetcode", externalId: "weekly-contest-500", name: "Weekly Contest 500", startsAt: new Date(1_800_000_000_000), durationSeconds: 5400, url: "https://leetcode.com/contest/weekly-contest-500" }]);
    expect(() => parseLeetCode({ errors: [] })).toThrow();
    expect(parseCodeChef({ future_contests: [
      { contest_code: "START200", contest_name: "Starters 200", contest_start_date_iso: "2026-03-04T14:30:00+00:00", contest_duration: "120" },
      { contest_code: "BAD", contest_name: "Bad", contest_start_date_iso: "not a date", contest_duration: "120" },
    ] })).toEqual([{ platform: "codechef", externalId: "START200", name: "Starters 200", startsAt: new Date("2026-03-04T14:30:00Z"), durationSeconds: 7200, url: "https://www.codechef.com/START200" }]);
    expect(() => parseCodeChef({})).toThrow();
  });
  it("calls each platform through the injected fetcher, never the network", async () => {
    const calls: string[] = [];
    const sources = defaultSources(async (url) => { calls.push(url); return {}; });
    for (const s of sources) await expect(s.fetch()).rejects.toThrow();
    expect(calls).toHaveLength(3);
    expect(calls.every((url) => /^https:\/\/(codeforces\.com|leetcode\.com|www\.codechef\.com)\//.test(url))).toBe(true);
  });
});

describe("base URLs", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("can point at a mock server, like the profile services", async () => {
    for (const name of ["CODEFORCES", "LEETCODE", "CODECHEF"]) vi.stubEnv(`${name}_BASE_URL`, "http://mock.test");
    const calls: string[] = [];
    for (const s of defaultSources(async (url) => { calls.push(url); return {}; })) await s.fetch().catch(() => undefined);
    expect(calls.map((url) => new URL(url).origin)).toEqual(Array(3).fill("http://mock.test"));
  });
});

describe("syncContests", () => {
  it("stores contests, is idempotent, and counts moves", async () => {
    let list = [info("codeforces", "1", hours(48)), info("codeforces", "2", hours(72))];
    const sources = [source("codeforces", true, () => list)];
    expect(await syncContests(sources, NOW)).toEqual({ created: 2, rescheduled: 0, cancelled: 0, failed: [] });
    expect(await syncContests(sources, NOW)).toEqual({ created: 0, rescheduled: 0, cancelled: 0, failed: [] });
    list = [info("codeforces", "1", hours(50)), info("codeforces", "2", hours(72))];
    expect(await syncContests(sources, NOW)).toMatchObject({ created: 0, rescheduled: 1 });
    expect(await prisma.contest.count()).toBe(2);
    expect((await prisma.contest.findFirstOrThrow({ where: { externalId: "1" } })).startsAt).toEqual(hours(50));
  });

  it("cancels contests a complete source stops listing, and restores them if they return", async () => {
    let list = [info("codechef", "A", hours(30)), info("codechef", "B", hours(40))];
    const sources = [source("codechef", true, () => list)];
    await syncContests(sources, NOW);
    list = [info("codechef", "A", hours(30))];
    expect(await syncContests(sources, NOW)).toMatchObject({ cancelled: 1 });
    expect((await prisma.contest.findFirstOrThrow({ where: { externalId: "B" } })).status).toBe("CANCELLED");
    list = [info("codechef", "A", hours(30)), info("codechef", "B", hours(40))];
    await syncContests(sources, NOW);
    expect((await prisma.contest.findFirstOrThrow({ where: { externalId: "B" } })).status).toBe("UPCOMING");
  });

  it("never cancels on a partial source or when a source fails", async () => {
    let list: ContestInfo[] | Error = [info("leetcode", "w1", hours(30)), info("leetcode", "w2", hours(40))];
    const partial = [source("leetcode", false, () => list)];
    await syncContests(partial, NOW);
    list = [info("leetcode", "w2", hours(40))];
    expect((await syncContests(partial, NOW)).cancelled).toBe(0);
    const complete = [source("leetcode", true, () => list)];
    list = new Error("outage");
    expect(await syncContests(complete, NOW)).toMatchObject({ cancelled: 0, failed: ["leetcode"] });
    expect(await prisma.contest.count({ where: { status: "UPCOMING" } })).toBe(2);
  });

  it("does not take an empty answer as every contest being cancelled", async () => {
    let list = [info("codechef", "A", hours(30)), info("codechef", "B", hours(40))];
    const sources = [source("codechef", true, () => list)];
    await syncContests(sources, NOW);
    list = [];
    expect((await syncContests(sources, NOW)).cancelled).toBe(0);
    expect(await prisma.contest.count({ where: { status: "UPCOMING" } })).toBe(2);
  });

  it("keeps going when one platform's contests cannot be stored", async () => {
    const broken = { ...info("codeforces", "1", hours(10)), durationSeconds: 9_999_999_999 };
    const result = await syncContests([source("codeforces", true, () => [broken]), source("codechef", true, () => [info("codechef", "X", hours(10))])], NOW);
    expect(result).toMatchObject({ created: 1, failed: ["codeforces"] });
  });

  it("keeps going when one platform fails", async () => {
    const result = await syncContests([source("codeforces", true, () => new Error("down")), source("codechef", true, () => [info("codechef", "X", hours(10))])], NOW);
    expect(result).toMatchObject({ created: 1, failed: ["codeforces"] });
  });
});

describe("ics", () => {
  it("builds a valid calendar with escaping, CRLF and folded lines", () => {
    const text = buildIcs([{ id: 7, platform: "codeforces", name: `Round, with; special\\chars and a very long name ${"x".repeat(120)}`, startsAt: new Date("2026-03-04T14:35:00Z"), durationSeconds: 7200, url: "https://codeforces.com/contests/7" }], NOW);
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain("DTSTART:20260304T143500Z");
    expect(text).toContain("DTEND:20260304T163500Z");
    expect(text).toContain("UID:contest-7@upsprint");
    expect(text).toContain("Round\\, with\\; special\\\\chars");
    expect(text.split("\r\n").every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
    expect(text.replace(/\r\n /g, "")).toContain(`${"x".repeat(120)}`);
    expect(buildIcs([{ id: 1, platform: "x", name: "n", startsAt: NOW, durationSeconds: 60, url: "https://e.test", status: "CANCELLED" }])).toContain("STATUS:CANCELLED");
  });
});

describe("GET /contests", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    await prisma.contest.createMany({ data: [
      { platform: "codeforces", externalId: "soon", name: "CF soon", startsAt: hours(5), durationSeconds: 7200, url: "https://e.test/1" },
      { platform: "leetcode", externalId: "later", name: "LC later", startsAt: hours(80), durationSeconds: 5400, url: "https://e.test/2" },
      { platform: "codechef", externalId: "running", name: "CC running", startsAt: hours(-1), durationSeconds: 7200, url: "https://e.test/3" },
      { platform: "codechef", externalId: "done", name: "CC done", startsAt: hours(-30), durationSeconds: 7200, url: "https://e.test/4" },
      { platform: "codeforces", externalId: "gone", name: "CF gone", startsAt: hours(9), durationSeconds: 7200, url: "https://e.test/5", status: "CANCELLED" },
    ] });
  });
  afterEachRestore();

  it("lists running and upcoming contests in order, without cancelled or finished ones", async () => {
    const res = await request(app).get("/contests").expect(200);
    expect(res.body.contests.map((c: { name: string }) => c.name)).toEqual(["CC running", "CF soon", "LC later"]);
    expect(res.body.contests[0]).toMatchObject({ endsAt: hours(1).toISOString(), status: "UPCOMING" });
  });
  it("filters by platform and date, and can include the past and cancelled ones", async () => {
    expect((await request(app).get("/contests?platform=codeforces,leetcode").expect(200)).body.contests).toHaveLength(2);
    expect((await request(app).get(`/contests?to=${hours(10).toISOString()}`).expect(200)).body.contests.map((c: { name: string }) => c.name)).toEqual(["CC running", "CF soon"]);
    const all = await request(app).get("/contests?status=all").expect(200);
    expect(all.body.contests.map((c: { name: string }) => c.name)).toEqual(["CC done", "CC running", "CF soon", "CF gone", "LC later"]);
  });
  it("rejects bad filters", async () => {
    await request(app).get("/contests?platform=hackerrank").expect(400);
    await request(app).get("/contests?limit=0").expect(400);
    await request(app).get("/contests?from=yesterday").expect(400);
  });
  it("exports a feed and a single contest as .ics", async () => {
    const feed = await request(app).get("/contests/calendar.ics?platform=codeforces").expect(200);
    expect(feed.headers["content-type"]).toContain("text/calendar");
    expect(feed.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    const id = (await prisma.contest.findFirstOrThrow({ where: { externalId: "later" } })).id;
    const one = await request(app).get(`/contests/${id}/calendar.ics`).expect(200);
    expect(one.text).toContain("SUMMARY:LC later");
    await request(app).get("/contests/99999/calendar.ics").expect(404);
  });
});

import { afterEach } from "vitest";
function afterEachRestore() { afterEach(() => { vi.useRealTimers(); }); }
