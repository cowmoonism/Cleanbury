-- Local operations rehearsal only. Apply last after crm-access as the migration owner.
BEGIN;
REVOKE ALL ON "FinanceDoc", "FinanceEvent", "PaymentEntry", "ServiceReservation",
 "FinanceTax", "FinanceDelivery", "InvoiceItemRevision", "DocumentNumber", "DocumentAttempt" FROM cb_crm;
REVOKE EXECUTE ON FUNCTION public.observe_overdue() FROM cb_crm;
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND
 relname IN ('FinanceDoc','FinanceEvent','PaymentEntry','ServiceReservation','FinanceTax','FinanceDelivery','InvoiceItemRevision','DocumentNumber','DocumentAttempt')
 AND has_any_column_privilege('cb_crm',oid,'SELECT,INSERT,UPDATE,REFERENCES')) OR
 has_function_privilege('cb_crm','public.observe_overdue()','EXECUTE') THEN
  RAISE EXCEPTION 'Unexpected financial privileges';
 END IF;
END $$;
COMMIT;
