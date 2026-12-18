BEGIN;
SET LOCAL lock_timeout = '5s';
-- Preserve the original form page and all legacy submissions. Both new
-- fields are unknown for those submissions. The API verifies route membership.
ALTER TABLE "WebsiteSubmission"
  ADD COLUMN "landingPage" varchar(96),
  ADD COLUMN "ctaPage" varchar(96),
  DROP CONSTRAINT "WebsiteSubmission_page_check",
  ADD CONSTRAINT "WebsiteSubmission_page_check"
    CHECK (page IN ('privacy', 'terms') OR page ~ '^[a-z0-9-]+[.]html$') NOT VALID,
  ADD CONSTRAINT website_journey CHECK (
    ("landingPage" IS NULL AND "ctaPage" IS NULL) OR
    ("landingPage" IS NOT NULL AND "ctaPage" IS NOT NULL
      AND "landingPage" ~ '^(privacy|terms|[a-z0-9-]+[.]html)$'
      AND "ctaPage" ~ '^(privacy|terms|[a-z0-9-]+[.]html)$')
  ) NOT VALID;
COMMIT;

-- Validation runs outside the exclusive ALTER lock.
ALTER TABLE "WebsiteSubmission"
  VALIDATE CONSTRAINT "WebsiteSubmission_page_check",
  VALIDATE CONSTRAINT website_journey;
