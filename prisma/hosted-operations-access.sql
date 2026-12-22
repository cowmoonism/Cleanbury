-- Additive delta after launch-access, owner-compat-access and owner-desk-access.
-- Stop CRM writes first. Apply operations-access last to assert Finance isolation.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT SELECT, INSERT ON "TeamNote","TeamNoteRevision" TO cb_crm;
GRANT SELECT (operation) ON "OutboxEvent" TO cb_crm;
GRANT SELECT ON "CallbackRevision" TO cb_crm;
GRANT INSERT("customerId","jobId","propertyId","visitId","teamNoteId",assignee,reason),
 UPDATE(assignee,"jobId","visitId") ON "Callback" TO cb_crm;
REVOKE UPDATE(note) ON "Callback" FROM cb_crm;
REVOKE ALL ON FUNCTION public.claim_callback() FROM cb_worker;
DO $$
BEGIN
 IF has_any_column_privilege('cb_crm','"FieldPhoto"','SELECT,INSERT') OR
 has_column_privilege('cb_crm','"User"','email','SELECT') OR
 has_any_column_privilege('cb_crm','"FieldTemplate"','UPDATE,INSERT') OR
 has_function_privilege('cb_worker','public.claim_callback()','EXECUTE')
 THEN RAISE EXCEPTION 'Apply the Owner launch restrictions first'; END IF;
END $$;
COMMIT;
