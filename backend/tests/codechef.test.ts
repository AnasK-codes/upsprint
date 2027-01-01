import { beforeEach, describe, expect, it, vi } from "vitest";
import axios from "axios";
import { prisma, resetDb, createUserWithCookie } from "./helpers.js";
import { fetchCodeChefProfile } from "../src/services/codechef.service.js";
import { processAccountSnapshot } from "../src/jobs/snapshot.job.js";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

beforeEach(async () => {
  vi.resetAllMocks();
  await resetDb();
});

const page = (rating: string, history = "") =>
  `<div class="user-details-container"></div>${rating}<script>var all_rating = [${history}];</script>`;
const ratingDiv = (value: string) => `<div class="rating-number">${value}</div>`;
const contest = (code: string, date: string, rating: string) =>
  JSON.stringify({ code, name: code, end_date: `${date} 00:00:00`, rating });
const serve = (html: string) => mockedAxios.get.mockResolvedValue({ data: html });

describe("CodeChef rating", () => {
  it.each(["1889", " 1889 ", "1889<span>?</span>", "1889?"])("reads %j from the header", async (value) => {
    serve(page(ratingDiv(value)));
    expect((await fetchCodeChefProfile("x")).rating).toBe(1889);
  });

  it("falls back to the latest contest when the header cannot be read", async () => {
    serve(page("", [contest("B", "2026-02-01", "1700"), contest("A", "2026-01-01", "1500")].join(",")));
    expect((await fetchCodeChefProfile("x")).rating).toBe(1700);
  });

  it("is null, not 0, for a profile without a rating", async () => {
    serve(page(""));
    expect((await fetchCodeChefProfile("x")).rating).toBeNull();
  });

  // The layout below copies codechef.com as served on 2027-01-01.
  const live = (global: string, country: string) => `<div class="user-details-container plr10"></div>
    <div class="rating-header text-center"><div class="rating-number">
      3355                </div><div>(Div 1)</div>
      <div class="rating-star">
        <span style="background-color:#D0011B">&#9733;</span><span style="background-color:#D0011B">&#9733;</span><span style="background-color:#D0011B">&#9733;</span> </div></div>
    <div class="rating-ranks"><ul class="inline-list">
      <li><a href="/ratings/all"><strong>
        ${global} </strong></a> Global Rank</li>
      <li><a href="/ratings/all?filterBy=Country%3D"><strong>
        ${country} </strong></a> Country Rank</li></ul></div>
    <div class="rating-header text-center"><div class="rating-number"> NA </div></div>
    <script>var userDailySubmissionsStats = [{"date":"2025-3-9","value":1},{"date":"2025-11-20","value":4}];
    var all_rating = [{"code":"A","rating":"1500","rank":"20","name":"A","end_date":"2025-01-15 15:00:00"},{"code":"B","rating":"1550","rank":"10","name":"B","end_date":"2025-02-15 15:00:00"}];</script>`;

  it("reads stars, ranks, rating changes and activity dates from the live layout", async () => {
    serve(live("61", "7"));
    const profile = await fetchCodeChefProfile("x");
    expect(profile).toMatchObject({ rating: 3355, stars: "3★", globalRank: 61, countryRank: 7 });
    expect(profile.calendar).toEqual({ [Date.UTC(2025, 2, 9) / 1000]: 1, [Date.UTC(2025, 10, 20) / 1000]: 4 });
    expect(profile.contests?.map((c) => [c.oldRating, c.newRating])).toEqual([[null, 1500], [1500, 1550]]);
  });

  it("does not take the country rank for the global one", async () => {
    serve(live("Inactive", "7"));
    expect(await fetchCodeChefProfile("x")).toMatchObject({ globalRank: null, countryRank: 7 });
  });

  it("calls a user missing only when CodeChef redirects away, not when the page is unreadable", async () => {
    mockedAxios.get.mockResolvedValue({ data: "<html>home</html>", request: { res: { responseUrl: "https://www.codechef.com/" } } });
    await expect(fetchCodeChefProfile("x")).rejects.toThrow("User not found");
    mockedAxios.get.mockResolvedValue({ data: "<html>checking your browser</html>", request: { res: { responseUrl: "https://www.codechef.com/users/x" } } });
    await expect(fetchCodeChefProfile("x")).rejects.toThrow("layout unavailable");
  });

  it("keeps the last rating when a later sync cannot read one", async () => {
    const { userId } = await createUserWithCookie();
    const account = await prisma.linkedAccount.create({ data: { userId, platform: "codechef", username: "x" } });
    serve(page(ratingDiv("1529")));
    await processAccountSnapshot(account);
    serve(page(""));
    await processAccountSnapshot(account);

    const current = await prisma.platformStatsCurrent.findUniqueOrThrow({ where: { linkedAccountId: account.id } });
    expect(current.rating).toBe(1529);
    const days = await prisma.dailyStat.findMany({ where: { linkedAccountId: account.id } });
    expect(days.map((day) => day.rating)).toEqual([1529]);
  });
});
