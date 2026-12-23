BEGIN;
-- Keep the active-visit path. A direct completion additionally needs a
-- submitted, version-matched Owner report attesting to this exact addition.
CREATE OR REPLACE FUNCTION public.check_addition() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF OLD."performedVisit" IS NOT NULL OR (OLD.decision<>'Proposed' AND (NEW.decision,NEW.evidence) IS DISTINCT FROM (OLD.decision,OLD.evidence)) THEN
  RAISE EXCEPTION 'Final decision';
 END IF;
 IF NEW."performedVisit" IS NOT NULL AND (OLD.decision<>'Approved' OR OLD.withdrawal IS NOT NULL OR NEW.withdrawal IS NOT NULL OR NOT EXISTS (
   SELECT FROM public."Visit" v WHERE v.id=NEW."performedVisit" AND v."jobId"=NEW."jobId" AND (
     v.stage='IN_PROGRESS' OR (v.stage='SUBMITTED' AND EXISTS (
       SELECT FROM public."FieldEntry" f WHERE f."visitId"=v.id AND f.version=v.version
       AND f."actorRole"='OWNER' AND f.stage='SUBMITTED' AND f.action='submit' AND f.actor=NEW."performedBy"
       AND f.payload->>'mode'='owner-direct' AND f.payload->>'role'='OWNER'
       AND jsonb_typeof(f.payload->'performedAdditions')='array'
       AND (f.payload->'performedAdditions') ? OLD.id::text
     ))
   )
 )) THEN RAISE EXCEPTION 'Active visit or matching direct report required'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_addition() FROM PUBLIC;
COMMIT;
