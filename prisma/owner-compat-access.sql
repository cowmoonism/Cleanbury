-- Delta only, after the limited launch profile and all 19 migrations.
-- Apply as the schema owner with operational access paused. Never grant to Web broadly.
BEGIN;
SET LOCAL lock_timeout = '5s';
REVOKE INSERT ON "Visit" FROM cb_crm;
GRANT INSERT ("jobId","start","end","before","after",instructions,notes,stage,version,"createdAt","updatedAt") ON "Visit" TO cb_crm;
GRANT INSERT (version,working), UPDATE (version,working) ON "LeadWork" TO cb_crm;
GRANT INSERT (version,"addressVersion","confirmedVersion","confirmedBy","confirmedAt"), UPDATE (version,"addressVersion","confirmedVersion","confirmedBy","confirmedAt") ON "Property" TO cb_crm;
GRANT INSERT ("createdBy","requestKey",digest,revision) ON "Job" TO cb_crm;
REVOKE ALL ON FUNCTION public.claim_callback() FROM cb_worker;
COMMIT;
