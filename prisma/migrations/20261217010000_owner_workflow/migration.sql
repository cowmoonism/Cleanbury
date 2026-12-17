BEGIN;
ALTER TABLE "LeadWork" ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0), ADD COLUMN working jsonb CHECK(jsonb_typeof(working)='object');
ALTER TABLE "Property" ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0),
 ADD COLUMN "addressVersion" integer NOT NULL DEFAULT 1 CHECK("addressVersion">0),
 ADD COLUMN "confirmedVersion" integer, ADD COLUMN "confirmedAt" timestamptz(3), ADD COLUMN "confirmedBy" text,
 ADD CONSTRAINT verified_address CHECK (
 (num_nonnulls("confirmedBy","confirmedAt","confirmedVersion")=0) OR
 (num_nonnulls("confirmedBy","confirmedAt","confirmedVersion")=3 AND "confirmedVersion"="addressVersion" AND btrim("confirmedBy")<>'' AND btrim(street)<>'' AND btrim(city)<>'' AND state IN ('CT','MA','RI') AND zip ~ '^[0-9]{5}(-[0-9]{4})?$'));
ALTER TABLE "Job" ADD COLUMN "createdBy" text, ADD COLUMN "requestKey" uuid, ADD COLUMN digest text,
 ADD COLUMN "closedSite" text, ADD CONSTRAINT job_intent CHECK(num_nonnulls("createdBy","requestKey",digest) IN(0,3));
CREATE UNIQUE INDEX "Job_createdBy_requestKey_key" ON "Job"("createdBy","requestKey");
ALTER TABLE "Visit" ADD COLUMN "closedSite" text;
-- Pin the best available legacy location before edits. This is not proof of confirmation.
UPDATE "Job" j SET "closedSite"=concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip)
 FROM "Property" p WHERE p.id=j."propertyId" AND j.stage IN ('COMPLETED','CANCELLED');
UPDATE "Visit" v SET "closedSite"=concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip)
 FROM "Job" j JOIN "Property" p ON j."propertyId"=p.id WHERE v."jobId"=j.id AND v.stage IN ('COMPLETED','CANCELLED','NO_SHOW');
CREATE FUNCTION public.pin_closed_site() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW."closedSite" IS NULL AND NEW.stage::text IN ('COMPLETED','CANCELLED','NO_SHOW') THEN
  IF TG_TABLE_NAME='Job' THEN
   SELECT concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip) INTO NEW."closedSite" FROM public."Property" p WHERE p.id=NEW."propertyId";
  ELSE
   SELECT concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip) INTO NEW."closedSite" FROM public."Property" p JOIN public."Job" j ON j."propertyId"=p.id WHERE j.id=NEW."jobId";
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER pin_job BEFORE INSERT OR UPDATE OF stage ON "Job" FOR EACH ROW EXECUTE FUNCTION public.pin_closed_site();
CREATE TRIGGER pin_visit BEFORE INSERT OR UPDATE OF stage ON "Visit" FOR EACH ROW EXECUTE FUNCTION public.pin_closed_site();
COMMIT;
