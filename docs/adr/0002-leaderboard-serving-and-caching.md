# ADR 0002 — Leaderboard serving and caching

**Status** Accepted for Phase 4

**Decision** Keep accounts, activity and durable scores in PostgreSQL. Use Redis sorted sets
as the serving index when the API and worker share `LEADERBOARD_BACKEND=redis`. The default
is `sql` for rollout and same-build comparisons. The API uses PostgreSQL when an active
projection is unavailable.

## Keys and ranking

| Key | Contents |
|---|---|
| `lb:<version>:global` | Visible users with a durable score |
| `lb:<version>:platform:<platform>` | Visible users with current or legacy platform stats |
| `lb:<version>:streak:<platform or all>` | Visible users with recorded activity |
| `lb:<version>:group:<id>:<metric>` | All current members for score, LeetCode streak, LeetCode total solved and contest rating |
| `lb:<version>:profiles` | Hydration fields and platform handles indexed by user ID |
| `lb:<version>:membership` | A reverse lookup of scores and keys for incremental moves |
| `lb:<version>:keys` | Registry of keys to verify and retire |
| `lb:active` | Pointer to a verified ready version |

Global, platform and streak boards have batch, branch and combined suffixes where
applicable, such as `:batch:2026:branch:CSE`. Group activity today and over seven days use
one SQL aggregate in each member's current timezone. Those results share the Redis page
cache.

The normalized score uses a fixed scale of 420, which exactly represents the increments
of the three platform weights. Platform boards pack rating and problems solved in an
integer whose value is exactly representable as a Redis double. Streak boards pack the
current streak and total active days. Integer IDs use a fixed-width inverse encoding so
Redis reverse ordering breaks ties by ascending user ID. The competition rank is one
plus the number of scores strictly greater. This gives ranks such as 1, 2, 2, 4 and distinct
row positions for jumping across pages. Group raw metrics use the original integer values.

Position and competition rank are read together with `ZREVRANGE`, `ZREVRANK` and `ZCOUNT`
inside one read script. Redis profile hydration uses one `HMGET` and a batched PostgreSQL
lookup for missing entries. Signed cursors are scoped to their board and serving version.
A version swap invalidates old cursors, and callers can restart or use `page`. Live
reordering can shift rows between requests.

## Memory estimate for 100,000 users

This estimate assumes 90,000 public users with both profile filters, an average of 2.2
ranked platforms, 1.5 active platforms and 0.8 combined streak entries per public user.
It also assumes 0.6 group memberships per registered user.

| Component | Estimated volume |
|---|---:|
| Global entries across four filters | 360,000 |
| Platform entries across four filters | 792,000 |
| Streak entries across four filters | 828,000 |
| Group entries across four metrics | 240,000 |
| Total sorted set entries | 2.22 million |

At a planning allowance of 80–128 bytes per sorted set entry, the sets use roughly
178–284 MB. Budget another 80–130 MB for reverse memberships and 60–120 MB for profiles.
With 20–30% allocator and key overhead, allow roughly 0.4–0.7 GB per version and 0.8–1.4 GB
during a nightly swap. Reserve headroom for BullMQ, Redis persistence, short-lived caches
and retries. The estimate depends on filter density, account counts, group structure and
profile size. Actual usage at each tier is **[MEASURE]**. Sample `MEMORY USAGE` on the
profile and membership hashes and representative sorted sets, and capture `INFO MEMORY`
before and during promotion.

## Updates, reconciliation and privacy

Platform workers compare current ranking fields and activity with their stored values.
The durable score and projection outbox entry share the account transaction. Profile,
visibility and membership changes use the same outbox. A worker applies the user's
additions and removals, profile and cache revision in one Redis transaction.

The nightly job merges the durable scores, then verifies all counts in a new Redis version
against one PostgreSQL snapshot. An advisory lock serializes projection writes and version
promotion. Reads keep using the previous version. PostgreSQL writes continue, and their
queued projections read the latest committed row once the new version is active. Old
keys expire after 60 seconds. An incomplete staging build expires automatically. The
drift counters report reverse membership differences and actual sorted set count differences.
The worker also builds an initial version when Redis serving is selected.

Public and group pages verify current PostgreSQL visibility or membership for their returned
user IDs. An out-of-date page that fails the check is recalculated from PostgreSQL. Private
group endpoints check the viewer's current membership before opening or reading any board.
A previously served public response may live through the HTTP or Next.js cache lifetime.

## Cache and live updates

- Redis stores hydrated pages for 12–15 seconds. Keys include the backend version and
  revision. A short lock coalesces misses across replicas. The cache has no in-process
  page store.
- Public GETs use ETags and five seconds of shared freshness plus a five-second
  stale-while-revalidate window. User ranks, group pages and SSE use private, no-store
  responses.
- The landing page's server-rendered top five revalidates every 30 seconds. The leaderboard
  uses TanStack Query with a 10-second stale time and keeps the prior page in the same view
  while fetching the next.
- Each API replica subscribes to Redis Pub/Sub once and fans out to its own connections.
  Redis Streams keep a bounded replay history for `Last-Event-ID`. If replay falls outside
  that history, the client refetches. The stream sends 15-second heartbeats. Group streams
  send refresh signals and recheck access. Account events require the owner's session.
- `upsprint_leaderboard_cache_requests_total` provides hit, miss and error counts.
  `upsprint_leaderboard_cache_hit_ratio` reports the local hit ratio. Aggregate counters
  across replicas for a fleet-wide ratio.
- `upsprint_leaderboard_projection_duration_seconds` distinguishes incremental updates
  from reconciliation. `upsprint_leaderboard_drift_users_total`,
  `upsprint_leaderboard_drift_boards_total` and `upsprint_leaderboard_sse_connections`
  track divergence and SSE connections.
