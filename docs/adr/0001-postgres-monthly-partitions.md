# Monthly PostgreSQL partitions for platform history

**Status** Accepted in Phase 3

## Decision

Use native monthly range partitions for the chart read model, DailyStat, and the raw payload archive, RawPlatformArchive. The current stats, contest results, and topic counts use ordinary PostgreSQL tables indexed by linked account.

The dashboard queries a known account and date range. Date partition bounds let PostgreSQL skip unrelated months, and the composite primary key supports the account lookup within each remaining partition. The archive receives changed provider payloads and expires data by capture date. A monthly range allows the worker to drop fully expired months without deleting each row individually. [PostgreSQL partitioning](https://www.postgresql.org/docs/16/ddl-partitioning.html)

TimescaleDB would add an extension and an operational dependency to the existing PostgreSQL deployment. The roadmap's read patterns need a per-account range lookup and predictable archive expiry, both of which the existing PostgreSQL runtime supports.

## Migration and rollback

1. Deploy the new tables and nullable snapshot hash. Existing snapshots stay readable. Current-stats reads use the new row when present and do one indexed lookup for an account that still needs backfilling.
2. Build the backend and run **npm run backfill:stats** from the backend directory against the migrated database. Each batch commits before logging its highest account ID. Resume with **npm run backfill:stats -- --after-id=LAST_ID**. A newer observation wins over older historical data. Historical rows carry the fields available in their payloads. Provider syncs populate contest and topic histories as upstream data becomes available.
3. The partition migration takes an exclusive lock and copies the daily stats and archive rows into the new parents in one transaction. Size the maintenance window and temporary free space for both tables before applying it to a populated database.
4. Roll back the application and worker binaries together if required. Leave the additive tables and partitions in place. Backfill before returning to Phase 3 so snapshots written by the older binaries appear in the read model. Restoring archive data that has already expired requires a database backup.

## Maintenance

The worker checks for partitions daily at 02:15 UTC. It creates the current and next three months in advance and relocates rows for those months from the default partition. A PostgreSQL advisory lock coordinates DDL across worker replicas. The maintenance connection needs permission to create and drop partitions under both parents.

**RAW_ARCHIVE_RETENTION_DAYS** defaults to 30 days. The worker drops fully expired archive partitions and deletes older rows in the cutoff month. Chart history stays available. Legacy raw fields already stored in PlatformSnapshot remain available for backfill and rollback.

## Verification

The check used PostgreSQL 16 with 120 synthetic users, 172 linked accounts, and 90 days of seeded history at one snapshot per day. The 30-day query returned the same 30 rows in both plans. With pruning enabled, PostgreSQL accessed two monthly partitions. With pruning disabled, it accessed all nine children, including the default partition. [Query](../../benchmarks/sql/phase3-daily-stat-pruning.sql) · [Recorded EXPLAIN output](evidence/phase3-pruning-plan.txt)

The M7 plan for Codeforces page one used the current-stats table and left the legacy snapshot scan unexecuted for this fully backfilled fixture. M12 recorded 295 bytes per compact snapshot including table and index storage, or 9,087 snapshot bytes per account per month at this fixture's density. The additional read models, submissions, and archive used 2,383,872 bytes in total. These figures describe the SQL fixture. [M7 SQL timings](evidence/phase3-m7-sql.json) · [Codeforces plan](evidence/phase3-m7-codeforces-plan.txt) · [M12 storage output](evidence/phase3-m12-storage.json)
