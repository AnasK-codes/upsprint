# UpSprint backend

Express 5 and TypeScript (ESM) API, a BullMQ worker, Prisma 7 on PostgreSQL, and Redis. Setup, features and deployment notes are in the [main README](../README.md).

## Layout

| Path | Contents |
| --- | --- |
| `src/server.ts`, `src/app.ts` | API process and its middleware and routes |
| `src/worker.ts` | Worker process: platform syncs, schedules, outbox relay, reminders and emails |
| `src/consumer.ts` | Event consumers, only when Kafka is configured |
| `src/platforms/`, `src/services/*.service.ts` | LeetCode, Codeforces, CodeChef and AtCoder adapters and parsers |
| `src/queues/` | Queues, rate limits, circuit breakers, schedules and catch-up of missed runs |
| `src/leaderboard/` | Redis and SQL leaderboards ([ADR 0002](../docs/adr/0002-leaderboard-serving-and-caching.md)) |
| `src/events/` | Transactional outbox and consumers ([ADR 0003](../docs/adr/0003-event-backbone.md)) |
| `src/notifications/`, `src/digest/`, `src/contests/` | Notifications, weekly digest and the contest calendar |
| `prisma/` | Schema and migrations |

## Commands

```bash
npm run dev       # API on port 4000
npm run build     # compiles to dist/
node dist/worker.js
npm run check     # types, lint and tests; the tests start containers, so Docker must be running
```

Settings are listed in [.env.example](.env.example).

## Handle ownership

Linking a handle does not import anything. Syncing, rankings and group competition start once the owner proves the handle is theirs: select **Verify handle** on the profile page, paste the code into the public field below, then select **Check profile**. The field can be restored afterwards.

| Provider | Editable field | Ownership check |
| --- | --- | --- |
| LeetCode | Summary | Public GraphQL profile `aboutMe` and username |
| Codeforces | First Name (English) | Official `user.info` API with historical handle lookup disabled |
| CodeChef | Full Name | Public profile header and the displayed CodeChef username |

Codes last 15 minutes. Getting a new code replaces the previous one. UpSprint
checks the current profile field against the stored hash and consumes the code
after verification. The same normalized handle can have only one active
verified claim per platform. UpSprint applies a 12-request limit per signed-in
user per 15 minutes across challenge creation, confirmation, and handle changes.

**Change handle** archives the old link and its activity, and needs a fresh proof. Disconnecting removes the link and releases the claim.

## Runbooks

- [Delete an account](../docs/runbooks/delete-account.sql)
