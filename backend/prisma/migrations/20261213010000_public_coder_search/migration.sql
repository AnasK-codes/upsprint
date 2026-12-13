CREATE INDEX "User_public_name_prefix_idx"
  ON "User" (lower(name) text_pattern_ops)
  WHERE "leaderboardVisibility" = 'GLOBAL_AND_GROUPS';

CREATE INDEX "LinkedAccount_verified_handle_prefix_idx"
  ON "LinkedAccount" (lower(username) text_pattern_ops)
  WHERE "verifiedAt" IS NOT NULL AND "archivedAt" IS NULL;
