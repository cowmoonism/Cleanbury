BEGIN;
-- Keep approval evidence when the customer withdraws before execution.
ALTER TABLE "WorkAddition" ADD COLUMN withdrawal text,
 ADD CONSTRAINT withdrawal_scope CHECK(withdrawal IS NULL OR
 (decision='Approved' AND "performedVisit" IS NULL AND length(btrim(withdrawal)) BETWEEN 1 AND 500));
CREATE FUNCTION public.prevent_withdrawal_edit() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF OLD.withdrawal IS NOT NULL THEN RAISE EXCEPTION 'Withdrawal already recorded'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.prevent_withdrawal_edit() FROM PUBLIC;
CREATE TRIGGER preserve_withdrawal BEFORE UPDATE OF withdrawal ON "WorkAddition" FOR EACH ROW EXECUTE FUNCTION public.prevent_withdrawal_edit();
COMMIT;
