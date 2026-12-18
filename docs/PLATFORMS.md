# More coding platforms: evaluation

Roadmap Phase 9, "More coding platforms". Candidates were evaluated in the order AtCoder, HackerRank, GeeksforGeeks. One adapter (AtCoder) is built.

## How this was evaluated

On 2026-12-18 a handful of single requests were made by hand with `curl`, using the same identifying User-Agent as the app, spaced two seconds apart. They read each platform's `robots.txt`, one public profile page, and the endpoint named below. Nothing was logged in, scraped in bulk, or stored. Tests and benchmarks never contact the real platforms: the adapter's tests use fixture HTML and a local server (`ATCODER_BASE_URL`).

"Verified" below means observed in those requests. Anything marked *not verified* was not checked and should not be relied on.

## Summary

| | Data access | Ownership proof | Metrics | Decision |
|---|---|---|---|---|
| **AtCoder** | Public profile page, plain HTML, no login | Editable **Affiliation** field | rating, highest rating, rank, title, rated matches | **Built** |
| **HackerRank** | Profile is a client-rendered page; the obvious REST path returned 404 | Not determined | Not determined | Deferred |
| **GeeksforGeeks** | Profile URL redirects; no stats found in static HTML | Not determined | Not determined | Deferred |

## 1. AtCoder (adapter built)

**Data access.** `GET https://atcoder.jp/users/<handle>` returns server-rendered HTML with no authentication (verified, HTTP 200). An unknown handle returns 404 (verified). The adapter parses the `Rank`, `Rating`, `Highest Rating`, `Rated Matches` and `Last Competed` rows, the title shown above the name, and the `Affiliation` row. It was run against the real page for a well-known handle and read the values correctly.

`https://atcoder.jp/users/<handle>/history/json` returns full contest history (verified, HTTP 200), but AtCoder's `robots.txt` contains `Disallow: /users/*/history/`. **The adapter does not use it.** The cost is that AtCoder has no per-contest history, rating-over-time chart or contest count beyond "rated matches". Revisit only if AtCoder publishes an API or permits it.

**Ownership proof.** The `Affiliation` field is user-editable, public, and appears in the profile table. It works like Codeforces' name field: the user pastes a one-time code (`US` + 20 hex characters) into Affiliation at `https://atcoder.jp/settings`, we read the public profile and compare a hash. The handle in the page must also match the linked handle. The affiliation text is never stored in snapshot raw data, since it may hold an active challenge. *Not verified:* a live end-to-end proof against a real account, and whether Affiliation has a length limit that would truncate the 22-character code. Do this once with a real account before relying on it.

**Supported metrics.**

| Metric | Supported | Notes |
|---|---|---|
| Rating, highest rating | yes | `null` for people who never competed |
| Global rank | yes | The "Rank" row; `1,204th` is parsed as 1204 |
| Rank title | yes | The title above the name (e.g. a dan/kyu name) |
| Problems solved, difficulty split, topics | **no** | Not on the profile page |
| Daily activity / streaks | **no** | No public calendar on the profile page |
| Contest history | **no** | Only via the disallowed `history` path |

**Fragility.** The parser reads HTML labels, as the CodeChef adapter does. A layout change makes it throw "layout unavailable", which surfaces as a failed sync rather than wrong numbers. Fixture tests pin the current markup.

**Scoring decision.** AtCoder is connected, synced and shown on profiles and the dashboard, but is **not part of the global leaderboard score** and has no contest calendar entries, goals, or notification follows. Giving it a weight would change every existing user's rank, which is a product decision. The platform leaderboard for AtCoder is available by rating.

## 2. HackerRank (deferred)

- `GET https://www.hackerrank.com/profile/<handle>` returned HTTP 200 (verified), but the page is a large client-rendered application, and `robots.txt` contains `Disallow: /profile/` and `Disallow: /rest/` for all crawlers (verified).
- `GET /rest/hackers/<handle>/profile` returned 404 (verified). Other undocumented JSON paths were not tried, and would also fall under the `/rest/` disallow.
- Ownership proof and supported metrics were **not determined**, because there is no permitted, stable data source to read them from.

**Decision:** do not build. Reconsider if HackerRank offers a public API or lifts the restriction.

## 3. GeeksforGeeks (deferred)

- `https://www.geeksforgeeks.org/user/<handle>/` redirected (301) to `/profile/<handle>` (verified, HTTP 200 after redirect).
- The static HTML contained none of the strings "coding score", "problems solved" or "institution rank" (verified by search), which suggests stats load client-side from an API that was not identified. Its `robots.txt` was only skimmed, and its rules for profile and API paths are **not verified**.
- Ownership proof and metrics were **not determined**.

**Decision:** not built. Needs a closer look at how the profile loads data and what its terms allow before an adapter is worth writing.

## What was added in code for AtCoder

- `backend/src/services/atcoder.service.ts`, `backend/src/platforms/atcoder.ts`: fetch (timeout, 4 MB cap, no redirects), pure parser, adapter. Handles are validated as 3 to 16 letters, digits or underscores before any request.
- `platforms/ownership.ts` (Affiliation provider), `platforms/types.ts` (`atcoder` added to `PLATFORM_NAMES`; new `RANKED_PLATFORMS`), `queues/config.ts` (concurrency 1, rate 1), `ATCODER_BASE_URL` override for tests.
- Leaderboard score SQL and `refreshLeaderboardScore` exclude AtCoder, and contest, notification and goal validation accept only ranked platforms.
- Frontend: connect on the profile page and in onboarding, platform card, dashboard rating chart and glyph. The AtCoder mark is a plain "AC" monogram because no logo asset was supplied. It does not imply any partnership.
- Tests: `backend/tests/atcoder.test.ts` (parser, fetch behaviour, ownership, sync, dashboard, leaderboard exclusion, connect route).

## Open items

- Live ownership check with a real AtCoder account (see above).
- Whether to give AtCoder a leaderboard weight, and what normalisation (ratings run roughly 0 to 4000+).
- Whether sync cadence or the one-request-at-a-time limit needs tuning once real traffic exists. Nothing was load-tested for AtCoder.
