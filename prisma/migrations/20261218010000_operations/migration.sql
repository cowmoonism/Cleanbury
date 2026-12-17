BEGIN;
-- Unique by worker across all days and all write paths, including review returns.
CREATE TABLE "RunningCrew" (
 "technicianId" uuid PRIMARY KEY REFERENCES "Technician"(id),
 "visitId" uuid NOT NULL REFERENCES "Visit"(id)
);
CREATE INDEX "RunningCrew_visitId_idx" ON "RunningCrew"("visitId");
LOCK TABLE "Visit","Assignment" IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS (SELECT FROM "Visit" v WHERE stage='IN_PROGRESS' AND NOT EXISTS(SELECT FROM "Assignment" a WHERE a."visitId"=v.id AND released IS NULL)) THEN RAISE EXCEPTION 'Review active visits before upgrade'; END IF;
END $$;
INSERT INTO "RunningCrew" SELECT a."technicianId",v.id FROM "Visit" v
 JOIN "Assignment" a ON a."visitId"=v.id AND a.released IS NULL WHERE v.stage='IN_PROGRESS';
CREATE FUNCTION public.guard_execution() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='Assignment' THEN
  IF TG_OP='UPDATE' AND (NEW."visitId",NEW."technicianId") IS DISTINCT FROM (OLD."visitId",OLD."technicianId") THEN RAISE EXCEPTION 'Immutable assignment'; END IF;
  IF (SELECT stage FROM public."Visit" WHERE id=NEW."visitId" FOR UPDATE)='IN_PROGRESS' THEN RAISE EXCEPTION 'Pause before changing crew'; END IF;
 ELSIF TG_OP='INSERT' AND NEW.stage='IN_PROGRESS' THEN RAISE EXCEPTION 'Assign before start';
 ELSIF TG_OP='UPDATE' AND OLD.stage<>NEW.stage THEN
  IF NEW.stage='IN_PROGRESS' THEN
   INSERT INTO public."RunningCrew" SELECT "technicianId",NEW.id FROM public."Assignment"
    WHERE "visitId"=NEW.id AND released IS NULL ORDER BY "technicianId";
   IF NOT FOUND THEN RAISE EXCEPTION 'Assign before start'; END IF;
  ELSIF OLD.stage='IN_PROGRESS' THEN DELETE FROM public."RunningCrew" WHERE "visitId"=NEW.id;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_execution() FROM PUBLIC;
CREATE TRIGGER guard_assignment BEFORE INSERT OR UPDATE ON "Assignment" FOR EACH ROW EXECUTE FUNCTION public.guard_execution();
CREATE TRIGGER guard_visit AFTER INSERT OR UPDATE OF stage ON "Visit" FOR EACH ROW EXECUTE FUNCTION public.guard_execution();

CREATE TABLE "ContactLog" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "leadId" uuid NOT NULL REFERENCES "Lead"(id),
 actor text NOT NULL, outcome text NOT NULL, note text NOT NULL, "nextStep" text NOT NULL,
 "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX "ContactLog_leadId_createdAt_idx" ON "ContactLog"("leadId","createdAt");
CREATE TABLE "Callback" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "leadId" uuid NOT NULL REFERENCES "Lead"(id),
 actor text NOT NULL, due timestamptz(3) NOT NULL, note text NOT NULL, version integer NOT NULL DEFAULT 1 CHECK(version>0),
 state text NOT NULL DEFAULT 'Open' CHECK(state IN('Open','Completed','Cancelled','Snoozed')),
 operation uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE INDEX "Callback_state_due_idx" ON "Callback"(state,due);
CREATE INDEX "Callback_leadId_idx" ON "Callback"("leadId");
CREATE TABLE "CrmIntent" (
 actor text NOT NULL, key uuid NOT NULL, digest text NOT NULL, result jsonb NOT NULL, PRIMARY KEY(actor,key)
);
ALTER TABLE "Job" ADD COLUMN revision integer NOT NULL DEFAULT 1, ADD COLUMN provisional jsonb;
CREATE TABLE "WorkAddition" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "jobId" uuid NOT NULL REFERENCES "Job"(id),
 body text NOT NULL, cents integer NOT NULL CHECK(cents>=0), decision text NOT NULL DEFAULT 'Proposed' CHECK(decision IN('Proposed','Approved','Declined')),
 actor text NOT NULL, evidence text, "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX "WorkAddition_jobId_idx" ON "WorkAddition"("jobId");
CREATE TRIGGER fixed_contact BEFORE UPDATE OR DELETE ON "ContactLog" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER fixed_intent BEFORE UPDATE OR DELETE ON "CrmIntent" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();

CREATE FUNCTION public.enqueue_callback() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.state IN ('Open','Snoozed') THEN
  INSERT INTO public."OutboxEvent"("leadId",type,operation,"availableAt") VALUES(NEW."leadId",'lead.followup',NEW.operation::text,NEW.due);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_callback() FROM PUBLIC;
CREATE TRIGGER queue_callback AFTER INSERT OR UPDATE ON "Callback" FOR EACH ROW EXECUTE FUNCTION public.enqueue_callback();
CREATE FUNCTION public.stop_callbacks() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.status IN ('LOST','CONVERTED') THEN
  UPDATE public."Callback" SET state='Cancelled',version=version+1 WHERE "leadId"=NEW.id AND state IN('Open','Snoozed');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stop_callbacks() FROM PUBLIC;
CREATE TRIGGER stop_callbacks AFTER UPDATE OF status ON "Lead" FOR EACH ROW EXECUTE FUNCTION public.stop_callbacks();
-- Superseded intents remain in the audit trail. Only the current operation is claimable.
CREATE FUNCTION public.claim_callback() RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text,city text,region text,source text,submitted timestamptz,status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT FROM public."WorkerHealth" WHERE destination='MOCK' AND (resume IS NULL OR resume<=now())) THEN RETURN; END IF;
 SELECT o.* INTO e FROM public."OutboxEvent" o JOIN public."Callback" c ON c."leadId"=o."leadId" AND c.operation::text=o.operation
 WHERE o.type='lead.followup' AND c.state IN ('Open','Snoozed') AND c.due<=now()
 AND ((o.state IN ('PENDING','RETRY_DUE') AND o."availableAt"<=now()) OR (o.state='LEASED' AND o."leaseUntil"<=now()))
 ORDER BY o."availableAt",o.id LIMIT 1 FOR UPDATE OF c,o SKIP LOCKED;
 IF NOT FOUND THEN RETURN; END IF;
 IF e.state='LEASED' THEN
   UPDATE public."DeliveryAttempt" SET outcome='AMBIGUOUS',reason='AMBIGUOUS',finished=now()
    WHERE "eventId"=e.id AND number=e.attempts AND finished IS NULL;
   UPDATE public."OutboxEvent" SET state='FAILED',"failureCode"='AMBIGUOUS',"completedAt"=now(),"leaseUntil"=NULL,"leaseToken"=NULL WHERE id=e.id;
   RETURN;
 END IF;
 UPDATE public."OutboxEvent" SET state='LEASED',"leaseUntil"=now()+interval '45 seconds',
  "leaseToken"=gen_random_uuid(),attempts=attempts+1,cycle=cycle+1,"failureCode"=NULL
  WHERE id=e.id RETURNING * INTO e;
 INSERT INTO public."DeliveryAttempt"("eventId",number) VALUES(e.id,e.attempts);
 RETURN QUERY SELECT e.id,e."leaseToken",e.attempts,l.id,l.reference::text,'Staff callback'::text,
  NULL::text,NULL::text,'internal'::text,l."createdAt",l.status::text
 FROM public."Lead" l JOIN public."Service" s ON s.code=l."requestedCode" WHERE l.id=e."leadId";
END $$;

REVOKE ALL ON FUNCTION public.claim_callback() FROM PUBLIC;
COMMIT;
