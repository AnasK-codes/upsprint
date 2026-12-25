// One store round trip as the API sees it: sequential calls spaced 20 ms apart (the 50 req/s of M1).
//   node scripts/roundtrip.mjs <out.json>
import fs from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
const require = createRequire(new URL("../../backend/package.json", import.meta.url));
const { Redis } = require("ioredis");
const pg = require("pg");

const redis = new Redis(process.env.REDIS_URL);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
async function measure(call) {
  const samples = [];
  for (let i = 0; i < 1500; i++) {
    const start = process.hrtime.bigint();
    await call();
    samples.push(Number(process.hrtime.bigint() - start) / 1e6);
    await sleep(20);
  }
  samples.sort((a, b) => a - b);
  return { samples: samples.length, p50: samples[750], p95: samples[1425] };
}
const out = { redisGet: await measure(() => redis.get("lb:revision")), postgresSelect1: await measure(() => pool.query("SELECT 1")) };
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2) + "\n");
console.log(out);
await redis.quit();
await pool.end();
