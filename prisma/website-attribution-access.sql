-- Upgrade delta for the existing restricted roles after website attribution.
-- Do not reapply the local development grants on a restricted database.
BEGIN;
SET LOCAL lock_timeout = '5s';
GRANT INSERT ("landingPage","ctaPage") ON "WebsiteSubmission" TO cb_runtime;
GRANT SELECT ("consentAt","consentVersion","utmSource","utmMedium","utmCampaign","utmTerm","utmContent") ON "Lead" TO cb_crm;
COMMIT;
