// Deterministic seeder for the UpSprint benchmark database.
//   npm run seed -- --users=1000
// Flags: --users=N (required) --seed=1 --days=180 --snapshots-per-day=4
//        --anchor=YYYY-MM-DD (default today UTC) --database-url=... --yes
//        --no-checksum --skip-rebuild --checksum-only (checksum an already-seeded DB, no truncate)
// Safety: truncates every table, and refuses databases whose name does not contain "bench".
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import pg from "pg";
// @ts-ignore plain JS module shared with the mock server
import {
  DAY, dayStart, fnv1a, mulberry32, profileFor, calendarString,
  leetcodeData, codeforcesUser, codeforcesSubmissions,
} from "../lib/gen.mjs";

// ---------- args ----------
const args = new Map<string, string>();
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) args.set(m[1], m[2] ?? "true");
}
const num = (k: string, d: number) => (args.has(k) ? Number(args.get(k)) : d);
const N = num("users", 0);
if (!Number.isInteger(N) || N <= 0) {
  console.error("usage: npm run seed -- --users=N [--seed --days --snapshots-per-day --anchor --yes]");
  process.exit(1);
}
const SEED = String(args.get("seed") ?? "1");
const DAYS = num("days", 180);
const SPD = num("snapshots-per-day", 4);
const anchorStr = args.get("anchor") ?? new Date().toISOString().slice(0, 10);
const ANCHOR = dayStart(Math.floor(Date.parse(anchorStr + "T00:00:00Z") / 1000));
const DB_URL = args.get("database-url") ?? process.env.DATABASE_URL ?? "postgresql://bench:bench@localhost:5433/upsprint_bench";
const dbName = new URL(DB_URL).pathname.slice(1);
if (!dbName.includes("bench")) {
  console.error(`Refusing to seed "${dbName}": database name must contain "bench".`);
  process.exit(1);
}

const P_LC = 0.8, P_CF = 0.5, P_CC = 0.3, P_GROUPS_ONLY = 0.1;
const BRANCHES: [string, number][] = [["CSE", 0.3], ["IT", 0.18], ["ECE", 0.16], ["ME", 0.12], ["EE", 0.1], ["CE", 0.08], ["CHE", 0.06]];
const BATCHES: [string, number][] = [["2021", 0.06], ["2022", 0.12], ["2023", 0.18], ["2024", 0.24], ["2025", 0.22], ["2026", 0.12], ["2027", 0.06]];

function pick<T>(rng: () => number, table: [T, number][]): T {
  let r = rng();
  for (const [v, w] of table) { if ((r -= w) < 0) return v; }
  return table[table.length - 1][0];
}
const iso = (unix: number) => new Date(unix * 1000).toISOString();

// ---------- size estimate ----------
const accountsEst = Math.round(N * (P_LC + P_CF + P_CC));
const snapsEst = accountsEst * DAYS * SPD;
const bytesEst = Math.round(N * P_LC) * DAYS * SPD * 1700 + Math.round(N * P_CF) * DAYS * SPD * 700 + Math.round(N * P_CC) * DAYS * SPD * 250;
console.log(`[seed] users=${N} days=${DAYS} snapshots/day=${SPD} anchor=${anchorStr} seed=${SEED}`);
console.log(`[seed] estimate: ~${accountsEst.toLocaleString()} accounts, ~${snapsEst.toLocaleString()} snapshot rows, ~${(bytesEst / 1e9).toFixed(1)} GB incl. TOAST (conservative legacy-payload estimate; actual compact sizes printed at the end)`);
if (snapsEst > 20_000_000 && !args.has("yes")) {
  console.error("[seed] more than 20M snapshot rows. Reduce --days/--snapshots-per-day (see README tiers) or pass --yes.");
  process.exit(1);
}

// ---------- db helpers ----------
type Col = { name: string; type: string; cast?: string };
const client = new pg.Client({ connectionString: DB_URL });

async function insert(table: string, cols: Col[], rows: any[][]) {
  if (!rows.length) return;
  const sel = cols.map((c, i) => `${c.cast ? `x${i}::${c.cast}` : `x${i}`}`).join(", ");
  const un = cols.map((_, i) => `$${i + 1}::${cols[i].type}[]`).join(", ");
  const as = cols.map((_, i) => `x${i}`).join(", ");
  const sql = `INSERT INTO "${table}" (${cols.map((c) => `"${c.name}"`).join(", ")}) SELECT ${sel} FROM unnest(${un}) AS t(${as})`;
  await client.query(sql, cols.map((_, i) => rows.map((r) => r[i])));
}

class Batcher {
  rows: any[][] = [];
  chars = 0;
  total = 0;
  constructor(private table: string, private cols: Col[], private maxRows = 10000, private maxChars = 6_000_000) {}
  async add(row: any[], size = 0) {
    this.rows.push(row);
    this.chars += size;
    if (this.rows.length >= this.maxRows || this.chars >= this.maxChars) await this.flush();
  }
  async flush() {
    if (!this.rows.length) return;
    this.total += this.rows.length;
    await insert(this.table, this.cols, this.rows);
    this.rows = [];
    this.chars = 0;
  }
}

const t0 = Date.now();
const lap = (msg: string) => console.log(`[seed] ${((Date.now() - t0) / 1000).toFixed(1)}s ${msg}`);

// Checksum v3: hashed per account in batches of accounts, combined in Node, so no single query
// holds more than ~CHUNK accounts of rows. v2 did it in one query; at 10k its per-account aggregate
// states overran the 2 GB container and crashed the Postgres backend (exit code 2).
async function checksum() {
  const CHUNK = 250;
  const md5 = (x: string) => crypto.createHash("md5").update(x).digest("hex");
  const counts = (await client.query(`SELECT
      (SELECT count(*) FROM "User") users, (SELECT count(*) FROM "LinkedAccount") accounts,
      (SELECT count(*) FROM "PlatformSnapshot") snapshots, (SELECT count(*) FROM "DailyActivity") activity,
      (SELECT count(*) FROM "Leaderboard") leaderboard`)).rows[0];
  const ids: string[] = (await client.query(`SELECT id FROM "LinkedAccount" ORDER BY id`)).rows.map((r) => r.id);
  const perAccount = async (sql: string) => {
    const hashes: string[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const r = await client.query(sql, [ids.slice(i, i + CHUNK)]);
      const byId = new Map(r.rows.map((x: any) => [x.a, x.h]));
      for (const id of ids.slice(i, i + CHUNK)) if (byId.has(id)) hashes.push(`${id}=${byId.get(id)}`);
    }
    return md5(hashes.join(","));
  };
  const snapshot_md5_v3 = await perAccount(`SELECT "linkedAccountId" a,
      md5(string_agg(id||':'||coalesce(rating,-1)||':'||"createdAt"::text||':'||md5("rawData"::text), ',' ORDER BY id)) h
    FROM "PlatformSnapshot" WHERE "linkedAccountId" = ANY($1) GROUP BY 1`);
  const activity_md5_v3 = await perAccount(`SELECT "linkedAccountId" a, md5(string_agg(date::text||':'||count, ',' ORDER BY date)) h
    FROM "DailyActivity" WHERE "linkedAccountId" = ANY($1) GROUP BY 1`);
  const leaderboard_md5 = (await client.query(`SELECT md5(string_agg("userId"||':'||score||':'||rank, ',' ORDER BY "userId")) h FROM "Leaderboard"`)).rows[0].h;
  console.log("[seed] checksum:", JSON.stringify({ ...counts, snapshot_md5_v3, activity_md5_v3, leaderboard_md5 }));
}

await client.connect();
if (args.has("checksum-only")) { await checksum(); await client.end(); process.exit(0); }
await client.query(`TRUNCATE "Leaderboard","DailyActivity","PlatformSnapshot","LinkedAccount","GroupMember","Group","User","JobRun","AccountQueueTask" RESTART IDENTITY CASCADE`);
lap("truncated");

// ---------- users ----------
const userCols: Col[] = [
  { name: "id", type: "int" }, { name: "email", type: "text" }, { name: "name", type: "text" },
  { name: "batch", type: "text" }, { name: "branch", type: "text" },
  { name: "createdAt", type: "timestamp" },
  { name: "leaderboardVisibility", type: "text", cast: `"LeaderboardVisibility"` },
];
type U = { id: number; platforms: string[] };
const users = new Batcher("User", userCols, 5000);
const userAccounts: { userId: number; platform: string }[] = [];
const groupsOnly = new Set<number>();
for (let id = 1; id <= N; id++) {
  const rng = mulberry32(fnv1a(`${SEED}:u:${id}`));
  const vis = rng() < P_GROUPS_ONLY ? "GROUPS_ONLY" : "GLOBAL_AND_GROUPS";
  if (vis === "GROUPS_ONLY") groupsOnly.add(id);
  await users.add([
    id, `user${id}@bench.local`, `Bench User ${id}`, pick(rng, BATCHES), pick(rng, BRANCHES),
    iso(ANCHOR - Math.floor(rng() * 400) * DAY), vis,
  ]);
  if (rng() < P_LC) userAccounts.push({ userId: id, platform: "leetcode" });
  if (rng() < P_CF) userAccounts.push({ userId: id, platform: "codeforces" });
  if (rng() < P_CC) userAccounts.push({ userId: id, platform: "codechef" });
}
await users.flush();
await client.query(`SELECT setval(pg_get_serial_sequence('"User"','id'), $1)`, [N]);
lap(`users: ${users.total}`);

// ---------- groups ----------
const groupCols: Col[] = [
  { name: "id", type: "int" }, { name: "name", type: "text" }, { name: "description", type: "text" },
  { name: "code", type: "text" }, { name: "createdAt", type: "timestamp" }, { name: "updatedAt", type: "timestamp" },
];
const gmCols: Col[] = [
  { name: "userId", type: "int" }, { name: "groupId", type: "int" }, { name: "role", type: "text" },
  { name: "joinedAt", type: "timestamp" },
];
{
  const grng = mulberry32(fnv1a(`${SEED}:groups`));
  const sizes: number[] = [Math.min(50, N), Math.min(500, N)];
  const small = Math.max(1, Math.floor(N / 15));
  for (let i = 0; i < small; i++) sizes.push(3 + Math.floor(grng() * 28)); // 3..30
  const groups = new Batcher("Group", groupCols, 5000);
  const gms = new Batcher("GroupMember", gmCols, 10000);
  const created = iso(ANCHOR - 100 * DAY);
  let members = 0;
  // All groups first: memberships reference them (FK), and at larger N the membership batch
  // fills before the group batch. Group rows use no RNG, so the generated data is unchanged.
  for (let g = 0; g < sizes.length; g++) {
    const gid = g + 1;
    const name = g === 0 ? "Bench Group 50" : g === 1 ? "Bench Group 500" : `Bench Small Group ${gid}`;
    await groups.add([gid, name, null, "B" + gid.toString(36).toUpperCase().padStart(5, "0"), created, created]);
  }
  await groups.flush();
  for (let g = 0; g < sizes.length; g++) {
    const gid = g + 1;
    const size = Math.min(sizes[g], N);
    // distinct members: sparse Fisher-Yates over 1..N
    const swapped = new Map<number, number>();
    for (let k = 0; k < size; k++) {
      const j = k + Math.floor(grng() * (N - k));
      const vj = swapped.get(j) ?? j + 1;
      const vk = swapped.get(k) ?? k + 1;
      swapped.set(j, vk);
      swapped.set(k, vj);
      await gms.add([vj, gid, k === 0 ? "ADMIN" : "MEMBER", iso(ANCHOR - Math.floor(grng() * 90) * DAY)]);
      members++;
    }
  }
  await groups.flush();
  await gms.flush();
  await client.query(`SELECT setval(pg_get_serial_sequence('"Group"','id'), $1)`, [sizes.length]);
  lap(`groups: ${sizes.length} (50, ${Math.min(500, N)}, ${small} small), memberships: ${members}`);
}

// ---------- accounts, activity, snapshots ----------
const accCols: Col[] = [
  { name: "id", type: "int" }, { name: "userId", type: "int" }, { name: "platform", type: "text" },
  { name: "username", type: "text" }, { name: "createdAt", type: "timestamp" },
  { name: "currentStreak", type: "int" }, { name: "lastActivityDate", type: "timestamp" },
  { name: "totalActiveDays", type: "int" },
  { name: "activitySupported", type: "boolean" }, { name: "submissionWatermark", type: "bigint" },
  { name: "verifiedAt", type: "timestamp" },
];
const actCols: Col[] = [
  { name: "linkedAccountId", type: "int" }, { name: "date", type: "timestamp" }, { name: "count", type: "int" },
  { name: "createdAt", type: "timestamp" }, { name: "updatedAt", type: "timestamp" },
];
const snapCols: Col[] = [
  { name: "linkedAccountId", type: "int" }, { name: "rating", type: "int" }, { name: "problemsSolved", type: "int" },
  { name: "rawData", type: "text", cast: "jsonb" }, { name: "createdAt", type: "timestamp" }, { name: "rankTitle", type: "text" },
  { name: "payloadHash", type: "text" },
];
const prefix: Record<string, string> = { leetcode: "lc_", codeforces: "cf_", codechef: "cc_" };
const accB = new Batcher("LinkedAccount", accCols, 5000);
const actB = new Batcher("DailyActivity", actCols, 20000);
const snapB = new Batcher("PlatformSnapshot", snapCols, 10000, 8_000_000);
const archiveB = new Batcher("RawPlatformArchive", [
  { name: "linkedAccountId", type: "int" }, { name: "capturedAt", type: "timestamp" },
  { name: "payloadHash", type: "text" }, { name: "payload", type: "text", cast: "jsonb" },
]);
const contestB = new Batcher("ContestResult", [
  { name: "linkedAccountId", type: "int" }, { name: "platform", type: "text" }, { name: "contestId", type: "text" },
  { name: "contestName", type: "text" }, { name: "date", type: "timestamp" }, { name: "rank", type: "int" },
  { name: "oldRating", type: "int" }, { name: "newRating", type: "int" },
]);
const tagsB = new Batcher("TagStat", [
  { name: "linkedAccountId", type: "int" }, { name: "tag", type: "text" }, { name: "solvedCount", type: "int" },
]);
const submissionsB = new Batcher("CodeforcesAcceptedSubmission", [
  { name: "linkedAccountId", type: "int" }, { name: "submissionId", type: "bigint" },
  { name: "submittedAt", type: "timestamp" }, { name: "problemKey", type: "text" },
  { name: "tags", type: "text", cast: "text[]" },
]);
const hash = (input: string) => crypto.createHash("sha256").update(input).digest("hex");

// Accounts must exist before dependents (FK), so insert them first.
type Acc = { id: number; userId: number; platform: string; username: string };
const accounts: Acc[] = userAccounts.map((a, i) => ({ id: i + 1, ...a, username: `${prefix[a.platform]}${a.userId}` }));
function seedActivity(account: Acc, profile = profileFor(account.username, ANCHOR)) {
  const submissions = account.platform === "codeforces" ? codeforcesSubmissions(account.username, ANCHOR) : [];
  const activity = new Map<number, number>();
  if (account.platform === "leetcode") {
    return { submissions, activity: profile.leetcode.activity as Map<number, number> };
  }
  if (account.platform === "codeforces") {
    for (const row of submissions) {
      if (row.verdict !== "OK") continue;
      const day = dayStart(row.creationTimeSeconds);
      activity.set(day, (activity.get(day) ?? 0) + 1);
    }
  } else {
    for (const offset of [0, 1, 3]) activity.set(ANCHOR - offset * DAY, offset + 1);
  }
  return { submissions, activity };
}

for (const a of accounts) {
  const { activity, submissions } = seedActivity(a);
  let last = 0;
  let streak = 0;
  let day = activity.has(ANCHOR) ? ANCHOR : ANCHOR - DAY;
  for (const activeDay of activity.keys()) last = Math.max(last, activeDay);
  while (activity.has(day)) {
    streak++;
    day -= DAY;
  }
  await accB.add([
    a.id, a.userId, a.platform, a.username, iso(ANCHOR - 200 * DAY),
    streak, last ? iso(last) : null, activity.size, true, submissions[0]?.id ?? null,
    iso(ANCHOR - 200 * DAY), // Generated handles stand in for the verified competition population.
  ]);
}
await accB.flush();
await client.query(`SELECT setval(pg_get_serial_sequence('"LinkedAccount"','id'), $1)`, [Math.max(1, accounts.length)]);
lap(`accounts: ${accounts.length}`);

const K = DAYS * SPD;
let sizeSum = 0, sizeCnt = 0;
let doneAcc = 0;
for (const a of accounts) {
  const rng = mulberry32(fnv1a(`${SEED}:s:${a.id}`));
  const prof = profileFor(a.username, ANCHOR);
  const { activity, submissions } = seedActivity(a, prof);
  for (const [d, c] of activity) await actB.add([a.id, iso(d), c, iso(ANCHOR), iso(ANCHOR)]);
  const accepted = submissions.filter((row) => row.verdict === "OK");
  const tags = new Map<string, number>();
  for (const row of accepted) {
    const tag = row.problem.tags[0];
    tags.set(tag, (tags.get(tag) ?? 0) + 1);
    await submissionsB.add([a.id, row.id, iso(row.creationTimeSeconds), `contest:${row.problem.contestId}:A`, `{${tag}}`]);
  }
  if (a.platform === "leetcode") {
    tags.set("array", Math.floor(prof.leetcode.total / 3));
    tags.set("binary-search", Math.floor(prof.leetcode.total / 8));
  }
  for (const [topic, count] of tags) await tagsB.add([a.id, topic, count]);

  const profileRating = prof[a.platform].rating;
  if (profileRating !== null) {
    await contestB.add([
      a.id, a.platform, "seed-1", "Synthetic rated contest", iso(ANCHOR - 7 * DAY),
      120, profileRating - 20, profileRating,
    ]);
  }

  for (let day = 0; day < DAYS; day++) {
    const dayUnix = ANCHOR - (DAYS - 1 - day) * DAY;
    for (let s = 0; s < SPD; s++) {
      const k = day * SPD + s;
      const f = K > 1 ? k / (K - 1) : 1;
      const ts = dayUnix + Math.floor((s * DAY) / SPD) + Math.floor(rng() * 1800);
      const noise = Math.round((rng() - 0.5) * 20);
      let rating: number | null, solved: number | null, title: string | null;
      let compact: Record<string, number | null>;
      let archive: unknown;
      const latest = k === K - 1;
      if (a.platform === "leetcode") {
        const p = prof.leetcode, sc = 0.35 + 0.65 * f;
        const e = Math.round(p.easy * sc), m = Math.round(p.medium * sc), h = Math.round(p.hard * sc);
        rating = p.rating ? Math.round(p.rating - (1 - f) * 150 + noise) : null;
        solved = e + m + h; title = null;
        compact = { easy: e, medium: m, hard: h, globalRank: p.globalRanking ?? p.profileRanking };
        if (latest) {
          archive = leetcodeData(a.username, { ...p, easy: e, medium: m, hard: h, total: solved, rating },
            calendarString(activity, dayUnix));
        }
      } else if (a.platform === "codeforces") {
        const p = prof.codeforces;
        rating = Math.round(p.rating - (1 - f) * 200 + noise);
        const maxR = Math.max(rating, p.maxRating - Math.round((1 - f) * 100));
        solved = accepted.filter((row) => row.creationTimeSeconds <= (latest ? dayUnix + DAY : ts)).length;
        compact = { maxRating: maxR };
        title = codeforcesUser(a.username, { ...p, rating, maxRating: maxR }, ts).rank;
        if (latest) archive = codeforcesUser(a.username, { ...p, rating, maxRating: maxR }, ts);
      } else {
        const p = prof.codechef;
        rating = Math.round(p.rating - (1 - f) * 150 + noise);
        solved = null;
        compact = { globalRank: p.globalRank };
        if (latest) archive = { rating, globalRank: p.globalRank, countryRank: p.countryRank };
        title = rating < 1400 ? "1★" : rating < 1600 ? "2★" : rating < 1800 ? "3★" : rating < 2000 ? "4★" : rating < 2200 ? "5★" : "6★";
      }
      const json = JSON.stringify(compact);
      const fullPayload = archive ? JSON.stringify(archive) : null;
      const payloadHash = hash(fullPayload ?? JSON.stringify({ rating, solved, ...compact }));
      sizeSum += json.length; sizeCnt++;
      await snapB.add([a.id, rating, solved, json, iso(ts), title, payloadHash], json.length);
      if (fullPayload) await archiveB.add([a.id, iso(ts), payloadHash, fullPayload], fullPayload.length);
    }
  }
  if (++doneAcc % 500 === 0) lap(`  accounts processed ${doneAcc}/${accounts.length}, snapshots ${snapB.total + snapB.rows.length}`);
}
await actB.flush();
await snapB.flush();
await archiveB.flush();
await contestB.flush();
await tagsB.flush();
await submissionsB.flush();
await client.query(`
  WITH days AS (
    SELECT DISTINCT a."userId", d.date::date AS day FROM "DailyActivity" d
    JOIN "LinkedAccount" a ON a.id = d."linkedAccountId" WHERE d.count > 0 AND d.date::date <= $1::date
  ), ordered AS (
    SELECT "userId", day, ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY day DESC) AS position FROM days
  ), totals AS (
    SELECT "userId", MAX(day) AS last_day, COUNT(*)::int AS active_days,
      COUNT(*) FILTER (WHERE day + (position - 1)::int = $1::date)::int AS streak_today,
      COUNT(*) FILTER (WHERE day + (position - 1)::int = $1::date - 1)::int AS streak_yesterday
    FROM ordered GROUP BY "userId"
  )
  UPDATE "User" u SET "combinedLastActivityDate" = t.last_day, "combinedActiveDays" = t.active_days,
    "combinedStreak" = COALESCE(NULLIF(t.streak_today, 0), t.streak_yesterday)
  FROM totals t WHERE u.id = t."userId"`, [iso(ANCHOR)]);
await client.query(`UPDATE "LinkedAccount" a
  SET "syncStatus" = 'OK', "lastSyncedAt" = s.latest
  FROM (SELECT "linkedAccountId", MAX("createdAt") latest FROM "PlatformSnapshot" GROUP BY 1) s
  WHERE a.id = s."linkedAccountId"`);
lap(`daily activity rows: ${actB.total}, snapshots: ${snapB.total} (avg rawData ${sizeCnt ? Math.round(sizeSum / sizeCnt) : 0} B JSON)`);

// ---------- leaderboard rebuild + vacuum ----------
{
  const jobPath = path.resolve(import.meta.dirname, "../../backend/dist/jobs/leaderboard.job.js");
  if (!fs.existsSync(jobPath)) {
    console.error(`[seed] ${jobPath} missing: run "npm run build" in backend/ first.`);
    process.exit(1);
  }
  const defaults: Record<string, string> = {
    DATABASE_URL: DB_URL, JWT_SECRET: "bench", JWT_EXPIRES_IN: "7d", GOOGLE_CLIENT_ID: "bench",
    GOOGLE_CLIENT_SECRET: "bench", GOOGLE_CALLBACK_URL: "http://localhost:4000/cb", FRONTEND_URL: "http://localhost:3000",
    NODE_ENV: "production", ADMIN_EMAILS: "admin@bench.local", NEXT_PUBLIC_API_URL: "http://localhost:4000",
  };
  process.env.DATABASE_URL = DB_URL; // never let a stray backend/.env point the rebuild at another DB
  for (const [k, v] of Object.entries(defaults)) process.env[k] ??= v;
  const { backfillStats } = await import(pathToFileURL(path.join(path.dirname(jobPath), "backfillStats.js")).href);
  await backfillStats();
  if (!args.has("skip-rebuild")) {
    const { rebuildLeaderboard } = await import(pathToFileURL(jobPath).href);
    const r = await rebuildLeaderboard();
    lap(`rebuildLeaderboard(): ${JSON.stringify(r)}`);
  }
}

for (const t of ["User", "Group", "GroupMember", "LinkedAccount", "PlatformSnapshot", "DailyActivity", "Leaderboard", "JobRun",
  "PlatformStatsCurrent", "DailyStat", "ContestResult", "TagStat", "RawPlatformArchive", "CodeforcesAcceptedSubmission"]) {
  await client.query(`VACUUM (ANALYZE) "${t}"`);
}
lap("VACUUM ANALYZE done");
await client.query(`SELECT pg_stat_statements_reset()`).catch(() => {});

const sizes = await client.query(`
  SELECT relname AS table, n_live_tup AS rows_est,
         pg_size_pretty(pg_total_relation_size(relid)) AS total,
         pg_size_pretty(pg_relation_size(relid)) AS heap
  FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC`);
console.table(sizes.rows);

if (!args.has("no-checksum")) await checksum();
await client.end();
lap("done");
process.exit(0); // backend's prisma pool keeps the loop alive
