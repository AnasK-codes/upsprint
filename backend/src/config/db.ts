import { Prisma, PrismaClient } from "@prisma/client";

import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import logger from "../utils/logger.js";
import { prismaQueryDuration } from "../utils/metrics.js";
const { Pool } = pg;

// Without a limit, requests wait forever for a connection while the database is unreachable.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000 });
// An idle connection dropped by the server is reported here; unhandled, it would end the process.
pool.on("error", (error) => logger.warn("Idle database connection lost", { error: error.message }));
const adapter = new PrismaPg(pool);

const log = [
  { emit: "event", level: "query" },
  { emit: "event", level: "error" },
] satisfies Prisma.LogDefinition[];

function createClient() {
  const client = new PrismaClient({ adapter, log });
  client.$on("query", (event) => {
    prismaQueryDuration.observe(event.duration / 1000);
    if (process.env.BENCH_CAPTURE_QUERIES === "true") {
      logger.debug("Prisma query", { query: event.query, params: event.params });
    }
  });
  client.$on("error", (event) => logger.error("Prisma query failed", { target: event.target }));
  return client;
}

const globalForPrisma = global as unknown as { prisma?: ReturnType<typeof createClient> };
const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Close Prisma and the underlying pg pool (used on graceful shutdown). */
export async function closeDb(): Promise<void> {
  await prisma.$disconnect();
  // The adapter may already have closed the pool; ending twice throws.
  try {
    await pool.end();
  } catch {
    /* already closed */
  }
}

export default prisma;
