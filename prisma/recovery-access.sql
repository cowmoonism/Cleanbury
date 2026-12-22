-- CRM-only recovery. Keep public intake, delivery worker and auth independent.
-- Apply after the Operations projection. Resume by reapplying the full grant sequence.
BEGIN;
SET LOCAL lock_timeout='5s';
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON ALL TABLES IN SCHEMA public FROM cb_crm;
REVOKE EXECUTE ON FUNCTION public.retry_delivery(uuid,text,uuid,int),public.observe_overdue() FROM cb_crm;
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace
 AND relkind IN ('r','p') AND (has_any_column_privilege('cb_crm',oid,'INSERT,UPDATE')
 OR has_table_privilege('cb_crm',oid,'DELETE,TRUNCATE'))) THEN
 RAISE EXCEPTION 'Unexpected write privilege'; END IF;
END $$;
COMMIT;
