-- Delete one account and everything that belongs to it. Run by hand when someone asks for deletion.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v email="person@example.com" -f docs/runbooks/delete-account.sql
--
-- Confirm the request came from the address on the account first. This cannot be undone.
-- It runs in one transaction and prints one row per deleted user: no row means the address has no account.
-- Cached boards drop the person at once; their ranks close up at the next leaderboard rebuild.
BEGIN;

CREATE TEMP TABLE doomed ON COMMIT DROP AS SELECT id FROM "User" WHERE lower(email) = lower(:'email');

-- Groups lose the member. An admin's role passes to the longest-standing member; an empty group is removed.
CREATE TEMP TABLE touched ON COMMIT DROP AS SELECT "groupId" FROM "GroupMember" WHERE "userId" IN (SELECT id FROM doomed);
SELECT id FROM "Group" WHERE id IN (SELECT "groupId" FROM touched) ORDER BY id FOR UPDATE;
DELETE FROM "GroupMember" WHERE "userId" IN (SELECT id FROM doomed);
UPDATE "GroupMember" SET role = 'ADMIN' WHERE id IN (
  SELECT DISTINCT ON (m."groupId") m.id FROM "GroupMember" m
  WHERE m."groupId" IN (SELECT "groupId" FROM touched)
    AND NOT EXISTS (SELECT 1 FROM "GroupMember" a WHERE a."groupId" = m."groupId" AND a.role = 'ADMIN')
  ORDER BY m."groupId", m."joinedAt", m.id);
DELETE FROM "Group" g WHERE g.id IN (SELECT "groupId" FROM touched)
  AND NOT EXISTS (SELECT 1 FROM "GroupMember" m WHERE m."groupId" = g.id);

-- These have no foreign key to "User".
DELETE FROM "AccountQueueTask" WHERE "userId" IN (SELECT id FROM doomed);
DELETE FROM "OutboxEvent" WHERE "userId" IN (SELECT id FROM doomed);
DELETE FROM "CollegeInterest" WHERE lower(email) = lower(:'email');

-- Deleting linked accounts cascades to snapshots, stats, contests, tags, submissions and raw copies.
DELETE FROM "Leaderboard" WHERE "userId" IN (SELECT id FROM doomed);
DELETE FROM "LinkedAccount" WHERE "userId" IN (SELECT id FROM doomed);
DELETE FROM "User" WHERE id IN (SELECT id FROM doomed) RETURNING id AS deleted_user;

COMMIT;
