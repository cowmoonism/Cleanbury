-- Apply as the migration owner after deployment, including on a restored DB.
BEGIN;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, cb_runtime;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO cb_runtime, cb_backup;
GRANT SELECT ON "Category","Service","PackageComponent","ServicePrice" TO cb_runtime;
GRANT SELECT (id,reference,"requestKey",digest) ON "Lead" TO cb_runtime;
GRANT INSERT (reference,"requestKey",digest,"firstName","lastName",phone,email,street,unit,
  city,state,zip,"requestedCode","preferredDate","preferredStart","preferredEnd",comments,
  source,"utmSource","utmMedium","utmCampaign","utmTerm","utmContent","consentVersion","consentAt",
  "updatedAt") ON "Lead" TO cb_runtime;
GRANT INSERT ("leadId"), SELECT (id,"leadId") ON "OutboxEvent" TO cb_runtime;
GRANT INSERT ("leadId","correlationId"), SELECT (id,"leadId") ON "AuditEvent" TO cb_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO cb_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO cb_backup;
COMMIT;
