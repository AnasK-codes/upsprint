import { createServer, type Server } from "node:http";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { processAccountSnapshot } from "../src/jobs/snapshot.job.js";
import { rebuildLeaderboard } from "../src/jobs/leaderboard.job.js";
import { getAdapter, isPlatform } from "../src/platforms/index.js";
import { ownershipProviders } from "../src/platforms/ownership.js";
import { fetchAtCoderProfile, isAtCoderHandle, parseAtCoderProfile } from "../src/services/atcoder.service.js";
import { createOwnershipChallenge, verifyOwnershipChallenge } from "../src/services/accountOwnership.js";
import { app, createUserWithCookie, prisma, resetDb } from "./helpers.js";

/** Pages shaped like AtCoder's profile markup. Handles and numbers are made up. */
const page = (o: { name: string; title?: string; affiliation?: string; stats?: string | null }) => `<!DOCTYPE html><html><head><title>${o.name} - AtCoder</title></head><body>
<div class="col-md-3 col-sm-12">
  <h3>
    ${o.title ? `<b>${o.title}</b><br>` : ""}
    <img src="//img.atcoder.jp/assets/flag32/JP.png"> <a href="/users/${o.name}" class="username"><span class="user-red">${o.name}</span></a>
  </h3>
  <table class="dl-table">
    <tr><th class="no-break">Country/Region</th><td>Japan</td></tr>
    <tr><th class="no-break">Birth Year</th><td>1999</td></tr>
    ${o.affiliation === undefined ? "" : `<tr><th class="no-break">Affiliation</th><td class="break-all">${o.affiliation}</td></tr>`}
  </table>
</div>
<div class="col-md-9 col-sm-12">
  ${o.stats === null ? "" : (o.stats ?? `<table class="dl-table mt-2">
    <tr><th class="no-break">Rank</th><td>1,204th <span class="gray">(Top 2.5%)</span></td></tr>
    <tr><th class="no-break">Rating</th><td><span class='user-blue'>1650</span></td></tr>
    <tr><th class="no-break">Highest Rating</th><td><span class='user-blue'>1712</span>
      <span class="gray">―</span> <span class="bold">Shodan</span> <span class="gray">(&#43;88 to promote)</span></td></tr>
    <tr><th class="no-break">Rated Matches <span class='glyphicon'></span></th><td>41</td></tr>
    <tr><th class="no-break">Last Competed</th><td>2026/12/13</td></tr>
  </table>`)}
</div></body></html>`;

describe("parseAtCoderProfile", () => {
  it("reads rating, highest rating, rank, title, matches and date", () => {
    expect(parseAtCoderProfile(page({ name: "sample_user", title: "Shodan", affiliation: "Some University" }))).toEqual({
      username: "sample_user", rating: 1650, maxRating: 1712, title: "Shodan", globalRank: 1204, ratedMatches: 41,
      lastCompeted: "2026-12-13", affiliation: "Some University",
    });
  });

  it("handles someone who has never competed, and a missing affiliation", () => {
    expect(parseAtCoderProfile(page({ name: "newbie_01", stats: null }))).toEqual({
      username: "newbie_01", rating: null, maxRating: null, title: null, globalRank: null, ratedMatches: null,
      lastCompeted: null, affiliation: null,
    });
  });

  it("decodes entities, so a challenge code with markup characters compares as typed", () => {
    expect(parseAtCoderProfile(page({ name: "abc", affiliation: "R&amp;D &lt;lab&gt;" })).affiliation).toBe("R&D <lab>");
  });

  it("refuses a page that is not a profile", () => {
    expect(() => parseAtCoderProfile("<html><body>Maintenance</body></html>")).toThrow("layout unavailable");
  });

  it("only accepts real handles", () => {
    for (const ok of ["abc", "Sample_User9", "a".repeat(16)]) expect(isAtCoderHandle(ok)).toBe(true);
    for (const bad of ["ab", "a".repeat(17), "has space", "dot.name", "../x", "a-b", ""]) expect(isAtCoderHandle(bad)).toBe(false);
  });
});

describe("with a local AtCoder", () => {
  let server: Server, hits: string[];
  const users = new Map<string, string>();
  const status = new Map<string, number>();

  beforeAll(async () => {
    server = createServer((req, res) => {
      hits.push(req.url!);
      const name = decodeURIComponent(req.url!.replace("/users/", ""));
      const forced = status.get(name);
      if (forced) { res.statusCode = forced; if (forced === 302) res.setHeader("Location", "/"); return res.end(); }
      const html = users.get(name);
      if (!html) { res.statusCode = 404; return res.end("not found"); }
      res.setHeader("Content-Type", "text/html"); res.end(html);
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    vi.stubEnv("ATCODER_BASE_URL", `http://127.0.0.1:${(server.address() as { port: number }).port}`);
  });
  afterAll(async () => { vi.unstubAllEnvs(); await new Promise((resolve) => server.close(resolve)); });
  beforeEach(async () => { await resetDb(); hits = []; users.clear(); status.clear(); });
  afterEach(() => { users.clear(); });

  it("is a registered platform with an adapter and an ownership provider", () => {
    expect(isPlatform("atcoder")).toBe(true);
    expect(getAdapter("atcoder").name).toBe("atcoder");
    expect(ownershipProviders.atcoder).toMatchObject({ field: "Affiliation", settingsUrl: "https://atcoder.jp/settings" });
  });

  it("fetches only the profile page, never the history endpoint that robots.txt disallows", async () => {
    users.set("sample_user", page({ name: "sample_user" }));
    expect((await fetchAtCoderProfile("sample_user")).rating).toBe(1650);
    expect(hits).toEqual(["/users/sample_user"]);
    expect(hits.some((url) => url.includes("history"))).toBe(false);
  });

  it("treats missing users and redirects as permanent, other failures as retryable, without leaving the site for odd handles", async () => {
    await expect(fetchAtCoderProfile("nobody_here")).rejects.toThrow("User not found");
    status.set("redirected", 302);
    await expect(fetchAtCoderProfile("redirected")).rejects.toThrow("User not found");
    status.set("broken_one", 503);
    await expect(fetchAtCoderProfile("broken_one")).rejects.not.toThrow("User not found");
    hits = [];
    await expect(fetchAtCoderProfile("../admin")).rejects.toThrow("User not found");
    expect(hits).toEqual([]);
  });

  it("maps to stats without storing the affiliation, and with no invented solved counts or contests", () => {
    const profile = parseAtCoderProfile(page({ name: "sample_user", title: "Shodan", affiliation: "USsecretchallengecode" }));
    const stats = getAdapter("atcoder").toStats(profile);
    expect(stats).toMatchObject({ rating: 1650, maxRating: 1712, rankTitle: "Shodan", globalRank: 1204, problemsSolved: null });
    expect(JSON.stringify(stats.rawData)).not.toContain("USsecret");
    expect(stats.contests).toBeUndefined();
    expect(stats.calendar).toBeUndefined();
  });

  it("proves ownership through the Affiliation field", async () => {
    const { userId } = await createUserWithCookie("ac@example.test");
    users.set("sample_user", page({ name: "sample_user", affiliation: "Some University" }));
    const account = await prisma.linkedAccount.create({ data: { userId, platform: "atcoder", username: "sample_user" } });
    const challenge = await createOwnershipChallenge(userId, account.id);
    expect(challenge.field).toBe("Affiliation");

    await expect(verifyOwnershipChallenge(userId, account.id)).rejects.toMatchObject({ status: 422 });
    users.set("sample_user", page({ name: "sample_user", affiliation: challenge.code }));
    const verified = await verifyOwnershipChallenge(userId, account.id);
    expect(verified.verifiedAt).not.toBeNull();
  });

  it("syncs a verified account, shows it on the dashboard API, and leaves the global leaderboard untouched", async () => {
    const { userId, cookie } = await createUserWithCookie("ac@example.test");
    await prisma.user.update({ where: { id: userId }, data: { onboardingStep: 4 } });
    users.set("sample_user", page({ name: "sample_user", title: "Shodan" }));
    const account = await prisma.linkedAccount.create({ data: { userId, platform: "atcoder", username: "sample_user", verifiedAt: new Date() } });
    await processAccountSnapshot({ id: account.id, userId, platform: "atcoder", username: "sample_user" }, true);

    expect(await prisma.platformStatsCurrent.findUniqueOrThrow({ where: { linkedAccountId: account.id } }))
      .toMatchObject({ rating: 1650, maxRating: 1712, rankTitle: "Shodan", globalRank: 1204, problemsSolved: null });
    expect(await prisma.linkedAccount.findUniqueOrThrow({ where: { id: account.id } })).toMatchObject({ syncStatus: "OK", activitySupported: false });

    const res = await request(app).get(`/users/${userId}/progress?range=90d`).set("Cookie", cookie).expect(200);
    const platform = res.body.platforms.find((p: { platform: string }) => p.platform === "atcoder");
    expect(platform).toMatchObject({ username: "sample_user", verified: true, coverage: { contests: 0, topics: 0, difficulty: false } });
    expect(res.body.ratings.atcoder).toMatchObject({ current: 1650, peak: 1650 });

    // Not scored: an AtCoder-only user has no leaderboard row, and one with LeetCode keeps their old score.
    await rebuildLeaderboard();
    expect(await prisma.leaderboard.count()).toBe(0);
    const lc = await prisma.linkedAccount.create({ data: { userId, platform: "leetcode", username: "lcuser", verifiedAt: new Date() } });
    await prisma.platformStatsCurrent.create({ data: { linkedAccountId: lc.id, rating: 1500, updatedAt: new Date() } });
    await rebuildLeaderboard();
    expect((await prisma.leaderboard.findUniqueOrThrow({ where: { userId } })).score).toBeCloseTo((1500 / 3000) * 0.8 * 1000, 5);
  });

  it("accepts the platform when connecting, and rejects an invalid AtCoder handle", async () => {
    const { cookie } = await createUserWithCookie("ac@example.test");
    users.set("sample_user", page({ name: "sample_user" }));
    const connect = (username: string) => request(app).post("/users/accounts/connect").set("Cookie", cookie).set("Origin", "http://localhost:3000").send({ platform: "atcoder", username });
    const ok = await connect("sample_user");
    expect([201, 202]).toContain(ok.status);
    expect((await connect("bad handle!")).status).toBe(400);
    expect((await connect("nobody_here")).status).toBe(400);
  });
});
