-- Apply only after owner-compat-access.sql and approval of the manual Owner workflow.
BEGIN;
SET LOCAL lock_timeout = '5s';
GRANT UPDATE(provisional,revision) ON "Job" TO cb_crm;
GRANT SELECT, INSERT(previous,successor) ON "ReturnInquiry" TO cb_crm;
-- Prisma supplies the timestamp and the initial callback version and state.
GRANT SELECT, INSERT("leadId",actor,outcome,note,"nextStep","createdAt") ON "ContactLog" TO cb_crm;
GRANT SELECT, INSERT(actor,key,digest,result) ON "CrmIntent" TO cb_crm;
GRANT SELECT, INSERT(actor,"leadId",due,note,version,state), UPDATE(actor,due,note,version,state,operation) ON "Callback" TO cb_crm;
GRANT SELECT, INSERT ("jobId",actor,body,cents,decision,"createdAt"),
 UPDATE(decision,evidence,withdrawal,"performedVisit","performedBy","performedAt") ON "WorkAddition" TO cb_crm;
-- Only migrated reminder schemas support linking a kept promise at conversion.
DO $$
BEGIN
 IF to_regclass('public."CallbackRevision"') IS NOT NULL THEN
  GRANT UPDATE ("jobId","visitId") ON "Callback" TO cb_crm;
  REVOKE UPDATE(note) ON "Callback" FROM cb_crm;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.claim_callback() FROM cb_worker;
COMMIT;
