-- Emergency read-only CRM fallback only. Drain Web and Worker before applying
-- as cb_migrate after the candidate launch grants. Preserve public intake,
-- authentication, audit and lead.created delivery. No schema or data changes.
BEGIN;
SET LOCAL lock_timeout = '5s';
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM cb_crm;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM cb_crm;
REVOKE EXECUTE ON FUNCTION public.claim_callback() FROM cb_worker;
DO $$
BEGIN
 IF EXISTS (
   SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relkind IN ('r','p','v','f') AND (
     has_any_column_privilege('cb_crm',c.oid,'INSERT,UPDATE')
     OR has_table_privilege('cb_crm',c.oid,'DELETE,TRUNCATE')
   )
 ) OR EXISTS (
   SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND has_function_privilege('cb_crm',p.oid,'EXECUTE')
 ) OR has_function_privilege('cb_worker','public.claim_callback()','EXECUTE') THEN
   RAISE EXCEPTION 'Unsafe fallback grants. Keep CRM stopped.';
 END IF;
END $$;
COMMIT;
