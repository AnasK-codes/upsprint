# Pre-launch audit

Branch `audit/pre-launch`, cut from `origin/main` at `51050b4`. Finished 2027-01-01. Nothing was pushed, deployed or written to production.

## 1. Verdict

**The code on this branch is ready to launch. What is in production today is not.** Three things stand between them:

1. **Deploy this branch.** Production still has the bugs below. The worst: when the worker crashes during a cold start it takes the API down with it, and all visitors share rate limits.
2. **Stop the Render instance from sleeping.** On the free plan the API and worker sleep together when nobody visits. Contest reminders, syncs and the weekly digest cannot run while asleep. This branch catches up on missed syncs and digests at startup, but a reminder for a contest that has already started is lost.
3. **Try Google sign-in and a real password reset email after the deploy.** Neither could be tested here.

## 2. Bugs fixed

Tests are in `backend/tests/`. "Browser" means checked by clicking through the local app, with no automated test.

### High: security, data loss, outages

| Bug | Main file | Test |
| --- | --- | --- |
| Anyone could sign up with an admin's address and get admin rights, because sign-up does not verify addresses | `middleware/admin.middleware.ts` | `authHardening` |
| Google sign-in matched accounts by address only, ignored Google's own id and accepted unverified addresses | `services/googleUser.service.ts`, `config/passport.ts` | `authHardening` |
| A slow Redis answer at startup crashed the worker, and the API with it (seen in production, 28 December to 1 January) | `worker.ts`, `utils/retry.ts` | `startupRetry` (the retry and timeouts, not a whole worker start) |
| Rate limits counted shared Cloudflare addresses, so strangers could lock each other out | `utils/clientIp.ts`, `middleware/rateLimit.middleware.ts` | `clientAddress` |
| One empty answer from a platform cancelled every upcoming contest | `contests/sync.ts` | `contests` |
| A missing value in a platform's answer erased good ratings, ranks, solved counts and topics | `jobs/writePlatformStats.ts` | `dataSafety` |
| Known vulnerabilities in dependencies, including a critical one in Next.js | lockfiles | `npm audit` |

### Medium: broken features and wrong data

| Bug | Main file | Test |
| --- | --- | --- |
| Live notifications never connected in production | `notifications/stream.ts` | `notifications` |
| Most CodeChef activity was dropped; stars and ranks were never read | `services/codechef.service.ts`, `services/platformHistory.ts` | `codechef` |
| Streaks never ended while a platform was unreachable | `jobs/activityProjection.ts` | `dataSafety` |
| Scheduled jobs that fell due while the host slept were lost | `queues/catchUp.ts` | `queues/queues` |
| If Redis restarted empty, no sync or reminder ran again until the worker restarted. Production Redis has persistence off | `queues/catchUp.ts` | `queues/queues`, and a live worker |
| A platform queue paused by the circuit breaker could stay paused for good | `queues/circuitBreaker.ts`, `queues/workers.ts` | `queues/queues`, `queues/unit` |
| One failed reminder dropped the others; emails held for quiet hours blocked everyone behind them | `notifications/reminders.ts`, `notifications/service.ts` | `notifications` |
| The worker exited when Kafka was unreachable | `events/runtime.ts`, `events/kafka.ts` | `events` |
| During an outage people looked signed out, and an expired session left pages half working | `hooks/useAuth.tsx`, `services/api.ts`, `middleware/auth.middleware.ts` | `authHardening` (API), browser (web) |
| With different capitals, one address could hold two accounts, or fail to sign in | `services/userEmail.ts` | `authHardening` |
| The "Live" board on the home page showed every platform as not linked | `leaderboard/service.ts`, `DemoWindow.tsx` | `leaderboard` |
| The dashboard overstated standing: rank 1 of 7 showed "Top 1%". It now shows 15% | `ProgressDashboard.tsx` | browser |
| New accounts stayed in UTC, so days and streaks ended at the wrong hour | `onboarding/page.tsx` | none: types and build only |

### Low

- While Redis was down, every request waited about 2 seconds (login 4.1 s). Now 5 to 50 ms. Timed by hand on the local stack, not a benchmark (`queues/ratelimit`).
- Duplicate sign-up, oversized ids, unknown time zones and leaving a group you are not in gave 500; parallel requests could pass the goal limit (`authHardening`, `groups`, `goals`).
- Failed Google sign-in showed raw JSON. Avatar addresses accepted any scheme. Signed-in responses could be cached.
- The manual Codeforces snapshot worked for unverified handles and gave 500 when Codeforces was down (`codeforces`).
- Activity said "problems" where LeetCode and CodeChef report submissions. The unread badge did not clear in other tabs.
- The web app lacked security headers, an error page, several page titles, and reduced motion on the landing page (browser).
- READMEs, env examples, `docker-compose.yml` and ADR 0002 disagreed with the code. Compose now exposes Postgres and Redis to this machine only.
- Tests loaded values from the developer's real `.env`.

## 3. Found but not fixed

| Finding | Risk | Suggested fix |
| --- | --- | --- |
| 7 advisories left in the backend (5 high, 2 moderate), all in Prisma's command-line tooling | Low: not in the request path | Move to Prisma 8 as its own task |
| Goal, streak and heatmap totals say "problems", but LeetCode and CodeChef report submissions | Medium: misleading numbers | Decide the wording (section 4) |
| Logging out clears the cookie but does not revoke the token | Low: a stolen token lasts up to 7 days; a password reset does end it | Short tokens, or a list of revoked ones |
| Login timing can reveal whether an address has an account; passwords can be 6 characters, and bcrypt ignores everything after 72 bytes | Low to medium | Compare against a dummy hash; require 8 characters |
| No limit on open leaderboard streams | Medium on a small instance | Cap per address |
| "Reset link sent" appears even when email is not configured | Low | Alert on the warning it logs |
| Daily stats use UTC days while streaks use the user's zone | Low: edges of the day differ | Store the zone with the day |
| `/readyz` fails when only Redis is down | Low: use `/healthz` for Render | Report Redis as degraded |
| `JobRun`, and `AccountQueueTask` without Redis, are never pruned | Low: slow growth | Prune in the nightly job |
| The outbox is polled every 500 ms | Low: keeps a free database awake | Slow down when idle |
| Group member lists are not paged | Low until groups are large | Page them |
| Digest emails have no `List-Unsubscribe` header | Low: deliverability | Add it |
| "See live leaderboard" sends signed-out visitors to sign-in, though the board is public | Low | Link straight to the board |
| The privacy page mentions a college interest form that no page shows | Low | Remove the line or mount the form |
| Unused components and images, such as `LiveRanks`, `HeroEffects`, `MarketingFaq` and `grid.svg` | None | Delete them in a cleanup |

## 4. Needs owner

1. **Before the deploy, look for clashing accounts.** Run this on the production database: `SELECT lower(email), count(*) FROM "User" GROUP BY 1 HAVING count(*) > 1;`. The migration leaves any it finds alone; merge or delete them by hand.
2. **Merge and deploy** `audit/pre-launch`. Render applies the migration during its build.
3. **Sign in with Google once** using the address in `ADMIN_EMAILS`. Admin pages now refuse password-only accounts.
4. **Keep Render awake**: move `upsprint-backend` to a paid instance, or have an uptime monitor call `https://api.upsprint.dev/healthz` every 10 minutes.
5. **Set the Render health check path** to `/healthz`. It is empty now.
6. **Check after the deploy**: Google sign-in, a password reset email, and that the notification bell updates without a reload.
7. **Decide the wording** for LeetCode and CodeChef counts: call them submissions everywhere, or stop adding them to problem totals.
8. **Deletion requests**: run `psql "$DATABASE_URL" -v email=person@example.com -f docs/runbooks/delete-account.sql`. There is no delete button in the app.
9. **CLAUDE.md** says "dark-first with a light mode", but the app is light only. Update whichever is wrong.
10. Optional: turn on persistence for the production Redis. Queued jobs are still lost when it restarts.

## 5. Migrations and changes on deploy

- **Migration `20270101000000_lowercase_emails` changes data**: it lower-cases stored addresses, skips any that would clash, and is safe to run again. It deletes nothing. Lower-casing cannot be undone without a backup.
- CodeChef activity, streaks, stars and ranks change after the next sync, so streak boards and badges may move.
- Missed jobs run as soon as the worker starts, so expect a sync shortly after the deploy.
- Limits per visitor: 300 API requests a minute, 10 failed logins and 30 registrations per 15 minutes.
- Avatar addresses must use https. Failed Google sign-in returns to the login page.
- New response headers on the web app, including a policy that stops other sites from framing it.
- Next.js 16.5.3 and Prisma 7.10.1. No dependency was added.
- The API additions are `user.platforms` on global board rows. Nothing was removed.
- `JWT_EXPIRES_IN` and `NEXT_PUBLIC_API_URL` are no longer needed by the backend.
- The tracked, empty `frontend/package-lock.json` was deleted. It made Next.js guess the wrong project root.

## 6. Not verified

- Google sign-in with real Google, and delivery of real email.
- The parsers against today's live platform pages. Tests use mocks, as required.
- Every production fix: cold starts, visitor addresses and live notifications can only be confirmed after the deploy.
- The browser time zone saved during onboarding, by clicking through after the change.
- The new error page with a real crash, and reduced motion with the system setting on.
- Safari, Firefox and screen readers. Only Chromium was used.
- Load. No benchmark was run.
- The container images and the full compose stack. Only the compose file's syntax was checked.

---

## Log: checks

| Check | Before | After |
| --- | --- | --- |
| `backend`: `npm run check` | Pass: 284 tests in 40 files, 24 lint warnings | Pass: 339 tests in 44 files, 24 lint warnings |
| `frontend/my-app`: `npm run check` | Pass: 4 tests, build | Pass: 4 tests, build |
| `backend`: `npm audit` | 30 (1 critical, 18 high) | 7 (5 high, 2 moderate) |
| `frontend/my-app`: `npm audit` | 18 (2 critical, 11 high) | 0 |

The lint warnings are mostly `no-explicit-any`. The frontend tests also print a Node notice that the package has no module type.

## Log: areas

| Area | State |
| --- | --- |
| Security: sign-in, sessions, CSRF, CORS, headers, limits, proxy | Checked: read, tested, and run locally |
| Security: access between users, and hidden profiles | Checked: a script tried each route as an outsider and as a hidden user; all refused or hidden |
| Security: handle ownership, input, injection, secrets, admin and metrics | Checked |
| Backend: errors, timeouts, races, queries, startup and shutdown | Checked |
| Database: migrations | Checked on an empty database and on one at the previous version; no drift, second run does nothing |
| Database: deletion, unlinking, partitions, day and month boundaries | Checked; deletion left no orphans |
| Worker, queues, schedules, outbox, parsers | Checked |
| Outages: Redis, Postgres, Kafka, email | Checked by stopping each one locally |
| Production memory and restarts | Checked read-only: about 178 to 229 MB of 512 MB, hourly averages. Vercel shows no runtime errors in 7 days |
| Frontend flows at 375 px, 768 px and desktop | Checked in Chromium. The app has no dark mode |
| Keyboard, focus, metadata, 404, legal pages, claims | Checked. No invented numbers or testimonials found |
| Bundle size and caching | Checked: about 290 KB of compressed JavaScript per page; largest file is the 186 KB hero image. Nothing worth changing |
| Slow queries under load | Not checked: needs a seeded benchmark run |
| Kubernetes and interview documents | Out of scope |
