import prisma from "../config/db.js";
import { recordJobRun } from "./jobRun.js";

const archiveName = /^RawPlatformArchive_p\d{6}$/;

function retentionDays() {
  const days = Number(process.env.RAW_ARCHIVE_RETENTION_DAYS ?? 30);
  if (!Number.isSafeInteger(days) || days <= 0 || days > 3650) {
    throw new Error("RAW_ARCHIVE_RETENTION_DAYS must be an integer from 1 to 3650");
  }
  return days;
}

export async function maintainStatsPartitions(now = new Date()) {
  const cutoff = new Date(now.getTime() - retentionDays() * 86_400_000);
  return prisma.$transaction(async (tx) => {
    for (const offset of [-1, 0, 1, 2, 3]) {
      const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      await tx.$executeRaw`SELECT upsprint_ensure_month_partition('DailyStat', ${month}::date)`;
      const end = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
      if (end > cutoff) {
        await tx.$executeRaw`SELECT upsprint_ensure_month_partition('RawPlatformArchive', ${month}::date)`;
      }
    }

    const partitions = await tx.$queryRaw<Array<{ name: string }>>`
      SELECT child.relname AS name
      FROM pg_inherits i JOIN pg_class child ON child.oid = i.inhrelid
      WHERE i.inhparent = 'public."RawPlatformArchive"'::regclass
        AND child.relname ~ '^RawPlatformArchive_p[0-9]{6}$'
        AND to_date(right(child.relname, 6) || '01', 'YYYYMMDD') + interval '1 month' <= ${cutoff}::timestamp
    `;
    for (const { name } of partitions) {
      // Names come from the catalog and must match the managed partition format.
      if (!archiveName.test(name)) continue;
      await tx.$executeRawUnsafe(`DROP TABLE public."${name}"`);
    }
    // Trim the cutoff month and any unpartitioned archival rows too.
    const boundary = await tx.rawPlatformArchive.deleteMany({ where: { capturedAt: { lt: cutoff } } });
    return { droppedPartitions: partitions.length, removedBoundaryRows: boundary.count };
  }, { timeout: 120_000, maxWait: 10_000 });
}

export function runPartitionMaintenance() {
  return recordJobRun("stats-partitions", () => maintainStatsPartitions(), ({ droppedPartitions, removedBoundaryRows }) =>
    `Dropped ${droppedPartitions} raw partitions and removed ${removedBoundaryRows} expired boundary rows`
  );
}
