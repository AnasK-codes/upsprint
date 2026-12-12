BEGIN;

LOCK TABLE "DailyStat", "RawPlatformArchive" IN ACCESS EXCLUSIVE MODE;
ALTER TABLE "DailyStat" RENAME TO "DailyStat_unpartitioned";
ALTER TABLE "RawPlatformArchive" RENAME TO "RawPlatformArchive_unpartitioned";

CREATE TABLE "DailyStat" (LIKE "DailyStat_unpartitioned" INCLUDING DEFAULTS)
  PARTITION BY RANGE (date);
ALTER TABLE "DailyStat"
  ADD CONSTRAINT "DailyStat_partitioned_pkey" PRIMARY KEY ("linkedAccountId", date),
  ADD CONSTRAINT "DailyStat_partitioned_account_fkey" FOREIGN KEY ("linkedAccountId")
    REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RawPlatformArchive" (LIKE "RawPlatformArchive_unpartitioned" INCLUDING DEFAULTS)
  PARTITION BY RANGE ("capturedAt");
ALTER TABLE "RawPlatformArchive"
  ADD CONSTRAINT "RawPlatformArchive_partitioned_pkey" PRIMARY KEY ("linkedAccountId", "capturedAt"),
  ADD CONSTRAINT "RawPlatformArchive_partitioned_account_fkey" FOREIGN KEY ("linkedAccountId")
    REFERENCES "LinkedAccount"(id) ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "RawPlatformArchive_capturedAt_idx" ON "RawPlatformArchive" ("capturedAt");

CREATE FUNCTION upsprint_ensure_month_partition(parent_name text, month_date date)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  lower_day date := date_trunc('month', month_date::timestamp)::date;
  upper_day date := (lower_day + interval '1 month')::date;
  partition_name text := parent_name || '_p' || to_char(lower_day, 'YYYYMM');
  default_name text := parent_name || '_default';
  key_name text;
BEGIN
  CASE parent_name
    WHEN 'DailyStat' THEN key_name := 'date';
    WHEN 'RawPlatformArchive' THEN key_name := 'capturedAt';
    ELSE RAISE EXCEPTION 'Unsupported partition parent: %', parent_name;
  END CASE;

  -- Serialize partition DDL across scheduler replicas and concurrent backfills.
  PERFORM pg_advisory_xact_lock(43214322);
  IF EXISTS (
    SELECT 1 FROM pg_inherits
    WHERE inhparent = to_regclass(format('public.%I', parent_name))
      AND inhrelid = to_regclass(format('public.%I', partition_name))
  ) THEN
    RETURN;
  END IF;

  IF to_regclass(format('public.%I', default_name)) IS NOT NULL THEN
    -- A delayed maintenance job may find rows already routed to DEFAULT.
    -- Hold the parent lock so live inserts cannot land there mid-transfer.
    EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', parent_name);
    EXECUTE format('CREATE TEMP TABLE upsprint_partition_transfer (LIKE public.%I) ON COMMIT DROP', parent_name);
    EXECUTE format(
      'WITH moved AS (DELETE FROM ONLY public.%I WHERE %I >= $1 AND %I < $2 RETURNING *)
       INSERT INTO pg_temp.upsprint_partition_transfer SELECT * FROM moved',
      default_name, key_name, key_name
    ) USING lower_day, upper_day;
  END IF;

  EXECUTE format('CREATE TABLE public.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
    partition_name, parent_name, lower_day, upper_day);

  IF to_regclass('pg_temp.upsprint_partition_transfer') IS NOT NULL THEN
    EXECUTE format('INSERT INTO public.%I SELECT * FROM pg_temp.upsprint_partition_transfer', parent_name);
    DROP TABLE pg_temp.upsprint_partition_transfer;
  END IF;
END;
$$;

DO $$
DECLARE month_date date;
BEGIN
  FOR month_date IN
    SELECT DISTINCT date_trunc('month', date::timestamp)::date FROM "DailyStat_unpartitioned"
    UNION SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'UTC') - interval '1 month',
                                 date_trunc('month', now() AT TIME ZONE 'UTC') + interval '3 months', '1 month')::date
  LOOP
    PERFORM upsprint_ensure_month_partition('DailyStat', month_date);
  END LOOP;

  FOR month_date IN
    SELECT DISTINCT date_trunc('month', "capturedAt")::date FROM "RawPlatformArchive_unpartitioned"
    UNION SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'UTC') - interval '1 month',
                                 date_trunc('month', now() AT TIME ZONE 'UTC') + interval '3 months', '1 month')::date
  LOOP
    PERFORM upsprint_ensure_month_partition('RawPlatformArchive', month_date);
  END LOOP;
END;
$$;

CREATE TABLE "DailyStat_default" PARTITION OF "DailyStat" DEFAULT;
CREATE TABLE "RawPlatformArchive_default" PARTITION OF "RawPlatformArchive" DEFAULT;
INSERT INTO "DailyStat" SELECT * FROM "DailyStat_unpartitioned";
INSERT INTO "RawPlatformArchive" SELECT * FROM "RawPlatformArchive_unpartitioned";
DROP TABLE "DailyStat_unpartitioned", "RawPlatformArchive_unpartitioned";

ALTER TABLE "DailyStat" RENAME CONSTRAINT "DailyStat_partitioned_pkey" TO "DailyStat_pkey";
ALTER TABLE "DailyStat" RENAME CONSTRAINT "DailyStat_partitioned_account_fkey" TO "DailyStat_linkedAccountId_fkey";
ALTER TABLE "RawPlatformArchive" RENAME CONSTRAINT "RawPlatformArchive_partitioned_pkey" TO "RawPlatformArchive_pkey";
ALTER TABLE "RawPlatformArchive" RENAME CONSTRAINT "RawPlatformArchive_partitioned_account_fkey" TO "RawPlatformArchive_linkedAccountId_fkey";

COMMIT;
