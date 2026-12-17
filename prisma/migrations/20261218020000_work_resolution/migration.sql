BEGIN;
-- A customer decision is not evidence of field execution.
ALTER TABLE "WorkAddition" ADD COLUMN "performedVisit" uuid REFERENCES "Visit"(id),
 ADD COLUMN "performedBy" text, ADD COLUMN "performedAt" timestamptz(3),
 ADD CONSTRAINT execution_proof CHECK (
 num_nonnulls("performedVisit","performedBy","performedAt")=0 OR
 (num_nonnulls("performedVisit","performedBy","performedAt")=3 AND decision='Approved'));
CREATE FUNCTION public.check_addition() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF OLD."performedVisit" IS NOT NULL OR (OLD.decision<>'Proposed' AND (NEW.decision,NEW.evidence) IS DISTINCT FROM (OLD.decision,OLD.evidence)) THEN
  RAISE EXCEPTION 'Final decision';
 END IF;
 IF NEW."performedVisit" IS NOT NULL AND (OLD.decision<>'Approved' OR NOT EXISTS (
 SELECT FROM public."Visit" v WHERE v.id=NEW."performedVisit" AND v."jobId"=NEW."jobId" AND v.stage='IN_PROGRESS'
 )) THEN RAISE EXCEPTION 'Active visit required'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_addition() FROM PUBLIC;
CREATE TRIGGER resolve_work BEFORE UPDATE ON "WorkAddition" FOR EACH ROW EXECUTE FUNCTION public.check_addition();
CREATE TABLE "ReturnInquiry" (
 "previous" uuid PRIMARY KEY REFERENCES "Lead"(id),
 "successor" uuid UNIQUE NOT NULL REFERENCES "Lead"(id),
 CHECK("previous"<>"successor")
);
COMMIT;
