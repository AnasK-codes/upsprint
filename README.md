<div align="center">

<img src="frontend/my-app/public/logo.png" width="88" alt="">

# UpSprint

**Your LeetCode, Codeforces and CodeChef progress, in one race.**

[**Try it at upsprint.dev**](https://upsprint.dev) · [Benchmarks](#benchmarks) · [Architecture](#architecture) · [Run it locally](#run-it-locally)

<img src="docs/images/home.jpg" width="900" alt="UpSprint home page with a sample leaderboard comparing four coders across three platforms">

</div>

Comparing coding progress with friends usually means opening a tab per person, per site. UpSprint puts everyone on one board, with verified handles, streaks and private study groups.

It is an independent project, not affiliated with or endorsed by any of these platforms.

## Features

| | |
|---|---|
| **Verified accounts** | Prove a handle is yours by pasting a one-time code into your public profile. Syncing starts after that. AtCoder can be linked too. |
| **Leaderboards** | Global, platform, streak and group boards, with batch and branch filters, search and live updates. |
| **Study groups** | Private boards with invite codes. A groups-only setting keeps you off public boards. |
| **Progress dashboard** | History charts, goals and streaks, with Codeforces activity counted in your timezone. |
| **Contests** | A contest list with calendar (`.ics`) export. |
| **Notifications and digest** | Badges and activity notifications need `EVENT_BACKBONE=on`. Email needs a Resend API key. |

The global score is based on ratings: up to 800 points from LeetCode and 600 each from Codeforces and CodeChef. AtCoder does not count towards it.

<div align="center">
<img src="docs/images/group-board.jpg" width="900" alt="Sample study group leaderboard">
<br><sub>Screenshots show sample data.</sub>
</div>

## Engineering highlights

- **Redis sorted-set leaderboards** with cursor pagination, updated per user and reconciled nightly against PostgreSQL. If Redis has no ready version, the API reads from PostgreSQL. [ADR 0002](docs/adr/0002-leaderboard-serving-and-caching.md)
- **Background sync** on BullMQ workers, with per-platform rate limits, retries with backoff and circuit breakers.
- **Transactional outbox** feeding leaderboard, badge and notification consumers, over Kafka/Redpanda or in process, with replay. [ADR 0003](docs/adr/0003-event-backbone.md)
- **Monthly PostgreSQL partitions** for daily history and archived platform payloads. [ADR 0001](docs/adr/0001-postgres-monthly-partitions.md)
- **Observability**: Prometheus metrics, Grafana dashboards, optional OpenTelemetry tracing and [service level objectives](docs/SLO.md) (targets, not yet measured).

## Benchmarks

p95 HTTP latency in milliseconds with 10,000 users. "Before" is the original app; "After" is Redis mode. Each figure is the median of three runs.

| Scenario | Before | After |
|---|---:|---:|
| 500-member group leaderboard | 5,159.03 | 17.39 |
| 50-member group leaderboard | 434.06 | 13.18 |
| Codeforces page 1, cold cache | 3,601.76 | 10.41 |
| Global leaderboard, warm cache | 1.23 | 6.13 |

Cached reads got slower, as the last row shows.

| Users | Full Redis reconciliation | Per-user update | Database commit to visible over HTTP |
|---:|---:|---:|---:|
| 1,000 | 157.96 ms | 7.04 ms | 39.55 ms |
| 10,000 | 1,583.33 ms | 7.20 ms | 39.01 ms |

The last column starts at the database commit. It excludes platform polling, the sync itself and queue delay.

These runs used one laptop (Apple M4, 16 GB), synthetic data and mock platforms, so they are not production figures. Raw results, SQL-mode comparisons and everything still unmeasured are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md); the method is in [benchmarks/METHODOLOGY.md](benchmarks/METHODOLOGY.md).

## Architecture

<img src="docs/images/architecture.webp" alt="UpSprint architecture: a Next.js web app calls an Express API; a BullMQ worker syncs LeetCode, Codeforces and CodeChef; data is kept in PostgreSQL and Redis; an optional event backbone feeds leaderboard, badge and notification consumers">

Dashed lines are active with `EVENT_BACKBONE=on`.

1. A verified account is queued for sync, and a repeating job queues all of them every `SYNC_INTERVAL_HOURS` (default 6).
2. A worker fetches the platform data and writes current stats and daily history to PostgreSQL.
3. The user's leaderboard entry is updated, and a nightly job reconciles every board.
4. The API serves boards from Redis or PostgreSQL, checking visibility before returning them.

## Tech stack

| Area | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query, Framer Motion |
| Backend | Node.js, Express 5, TypeScript, zod |
| Data | PostgreSQL with Prisma 7, Redis |
| Jobs and events | BullMQ, Kafka-compatible broker (Redpanda) |
| Auth | Google OAuth 2.0 and email/password, `httpOnly` cookie sessions |

## Run it locally

### With Docker

Needs Docker with Compose v2.

```bash
cp .env.example .env   # set JWT_SECRET (openssl rand -hex 32) and Google OAuth credentials
docker compose up --build
```

| Service | Address |
|---|---|
| Web app | http://localhost:3000 |
| API (`/healthz`, `/readyz`) | http://localhost:4000 |
| Grafana (user `admin`, password `GRAFANA_ADMIN_PASSWORD`) | http://localhost:3001 |
| Prometheus | http://localhost:9090 |

Optional settings:

- **Redis leaderboards**: set `LEADERBOARD_BACKEND=redis` in `.env`. The default is `sql`.
- **Event backbone**: set `EVENT_BACKBONE=on` and `KAFKA_BROKERS=redpanda:9092`, then add `--profile events`.
- **Tracing**: set `OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318`, then add `--profile tracing`.

<details>
<summary><b>Without Docker, and upgrading an existing database</b></summary>

### Without Docker

Needs Node.js 22+, PostgreSQL 14+ and Redis.

```bash
cd backend
npm install
cp .env.example .env   # set DATABASE_URL, JWT_SECRET and Google OAuth credentials
npx prisma migrate dev
npm run dev            # API on port 4000
```

The worker runs separately, from `backend/`:

```bash
npm run build
node dist/worker.js
```

And the web app:

```bash
cd frontend/my-app
npm install
cp .env.example .env.local
npm run dev            # port 3000
```

All settings are listed in [backend/.env.example](backend/.env.example).

### Upgrading an existing database

After migrating, run the resumable backfill from `backend/`:

```bash
npm run build && npm run backfill:stats
```

See the [migration guide](docs/adr/0001-postgres-monthly-partitions.md).

</details>

## Checks

There is no hosted CI. Run these locally in `backend/` and `frontend/my-app/`:

```bash
npm run check
```

The backend tests start disposable containers, so Docker must be running.

## Security and privacy

- **Sessions**: the JWT lives only in an `httpOnly` cookie. It is never returned in a JSON body or put in a URL, and there is no Bearer-header login.
- **Password reset**: emailed links work once and expire after 30 minutes; only their hash is stored. A reset signs out every session, within 10 seconds on other API replicas. Needs `RESEND_API_KEY` and `EMAIL_FROM`.
- **Google sign-in**: the callback hands the frontend a random single-use code (stored hashed, about 60 seconds), which `POST /auth/exchange` swaps for the cookie. The OAuth `state` is checked too.
- **CSRF**: state-changing requests are checked by `Origin` (or `Referer`) against `FRONTEND_URL`.
- **Validation**: request bodies, queries and params are validated with zod.
- **Rate limiting**: shared through Redis when `REDIS_URL` is set, otherwise per process, with stricter limits on auth.
- **Visibility**: groups-only users never appear on public boards, and group data requires membership.
- **Metrics**: `/metrics` needs `Authorization: Bearer $METRICS_TOKEN` and returns 404 if the token is unset.

## Deployment notes

<details>
<summary><b>Cookie, origin and environment settings</b></summary>

- **Same site (recommended)**: host the web app and API under one domain (such as `app.example.com` and `api.example.com`) with `COOKIE_SAMESITE=lax` and `COOKIE_DOMAIN=.example.com`.
- **Cross-site**: production defaults to `SameSite=None; Secure`. Browsers that block third-party cookies, including Safari by default, will not keep you signed in.
- Set `FRONTEND_URL` to the exact frontend origin, `NODE_ENV=production`, and register `GOOGLE_CALLBACK_URL` in Google Cloud.
- On the frontend, set `NEXT_PUBLIC_API_URL` to the API and `NEXT_PUBLIC_SITE_URL` to the canonical site origin.
- Testimonials appear only once approved ones are added to [testimonials.ts](frontend/my-app/src/components/marketing/testimonials.ts).

</details>

## More documentation

- [Roadmap](docs/ROADMAP.md)
- [Supported platforms evaluation](docs/PLATFORMS.md)
- [Benchmark harness](benchmarks/README.md)
