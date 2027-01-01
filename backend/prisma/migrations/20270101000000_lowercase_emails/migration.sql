-- Addresses are now stored in lower case, so one address cannot hold two accounts. Accounts whose
-- lower-case form is shared with another account are left alone for the owner to resolve.
-- Safe to run again.
UPDATE "User" u SET email = lower(u.email)
WHERE u.email <> lower(u.email)
  AND NOT EXISTS (SELECT 1 FROM "User" o WHERE o.id <> u.id AND lower(o.email) = lower(u.email));
