-- Apply last, after generic role grants. Only the launch runtime roles can log in.
BEGIN;
REVOKE ALL ON "FinanceDoc","FinanceEvent","PaymentEntry","ServiceReservation","FinanceTax","FieldPhoto","FieldTemplate" FROM cb_crm;
REVOKE ALL ON FUNCTION public.observe_overdue() FROM cb_crm;
REVOKE ALL ON "PublishedImage" FROM cb_runtime;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM cb_cms;
REVOKE ALL ON FUNCTION public.claim_delivery(text) FROM cb_worker;
REVOKE UPDATE, INSERT ON "StaffInvite" FROM cb_auth;
GRANT UPDATE ("closedAt") ON "StaffInvite" TO cb_auth;
GRANT EXECUTE ON FUNCTION public.delivery_status() TO cb_runtime;
-- Owner execution needs checklist definitions, never media or template writes.
GRANT SELECT ON "FieldTemplate" TO cb_crm;
REVOKE ALL ON "ReturnInquiry","ContactLog","Callback","WorkAddition","CrmIntent" FROM cb_crm;
REVOKE ALL ON FUNCTION public.claim_callback() FROM cb_worker;
REVOKE ALL ON "TeamNote","TeamNoteRevision","FinanceDelivery","InvoiceItemRevision" FROM cb_crm;
REVOKE SELECT(operation) ON "OutboxEvent" FROM cb_crm;
DO $$
BEGIN
  IF to_regclass('public."CallbackRevision"') IS NOT NULL THEN
    REVOKE ALL ON "CallbackRevision" FROM cb_crm;
  END IF;
END $$;
REVOKE ALL ON "DocumentNumber","DocumentAttempt" FROM cb_crm;
COMMIT;
