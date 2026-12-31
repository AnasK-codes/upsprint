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
