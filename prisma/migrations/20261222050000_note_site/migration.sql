BEGIN;
SET LOCAL lock_timeout='5s';
-- Keep old text readable without asserting it belongs to the current address.
ALTER TABLE "TeamNote"
  ADD COLUMN "addressVersion" integer CHECK ("addressVersion">0),
  ADD COLUMN "siteLabel" text;
COMMIT;
