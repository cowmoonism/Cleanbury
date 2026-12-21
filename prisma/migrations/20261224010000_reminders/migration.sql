BEGIN;
SET LOCAL lock_timeout = '5s';

-- Capture the writer of each event once. Never infer missing historical roles.
CREATE FUNCTION public.snapshot_event_author() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 SELECT u.name,u.role::text INTO NEW."actorName",NEW."actorRole"
 FROM public."User" u WHERE u.id=NEW.actor;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.snapshot_event_author() FROM PUBLIC;
ALTER TABLE "Activity" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "Activity" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();
ALTER TABLE "ContactLog" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "ContactLog" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();
ALTER TABLE "FieldEntry" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "FieldEntry" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();
ALTER TABLE "WorkAddition" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "WorkAddition" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();
ALTER TABLE "FinanceEvent" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "FinanceEvent" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();
ALTER TABLE "PaymentEntry" ADD COLUMN "actorName" text, ADD COLUMN "actorRole" text;
CREATE TRIGGER snapshot_author BEFORE INSERT ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION public.snapshot_event_author();

ALTER TABLE "Callback" ALTER COLUMN "leadId" DROP NOT NULL,
 ADD COLUMN "customerId" uuid REFERENCES "Customer"(id),
 ADD COLUMN "propertyId" uuid REFERENCES "Property"(id),
 ADD COLUMN "jobId" uuid REFERENCES "Job"(id),
 ADD COLUMN "visitId" uuid REFERENCES "Visit"(id),
 ADD COLUMN "teamNoteId" uuid REFERENCES "TeamNote"(id),
 ADD COLUMN "originalDue" timestamptz(3), ADD COLUMN creator text, ADD COLUMN assignee text,
 ADD COLUMN reason text NOT NULL DEFAULT 'Follow-up',
 ADD CONSTRAINT reminder_target CHECK ("leadId" IS NOT NULL OR "customerId" IS NOT NULL);
CREATE INDEX "Callback_customerId_idx" ON "Callback"("customerId");
CREATE INDEX "Callback_propertyId_idx" ON "Callback"("propertyId");
CREATE INDEX "Callback_jobId_idx" ON "Callback"("jobId");
CREATE INDEX "Callback_visitId_idx" ON "Callback"("visitId");
CREATE INDEX "Callback_teamNoteId_idx" ON "Callback"("teamNoteId");
CREATE TABLE "CallbackRevision" (
 "callbackId" uuid NOT NULL REFERENCES "Callback"(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version int NOT NULL, actor text, "actorName" text, "actorRole" text,
 assignee text, "assignedName" text, at timestamptz(3) NOT NULL DEFAULT now(),
 due timestamptz(3) NOT NULL, state text NOT NULL, operation uuid NOT NULL, action text NOT NULL,
 "customerId" uuid,"propertyId" uuid,"jobId" uuid,"visitId" uuid,
 PRIMARY KEY ("callbackId",version)
);
CREATE TRIGGER fixed_reminder_revision BEFORE UPDATE OR DELETE ON "CallbackRevision" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();

-- A legacy actor and due date are original only at version one. Never re-open or
-- re-enqueue old records. No fabricated change timestamp is written for old rows.
ALTER TABLE "Callback" DISABLE TRIGGER queue_callback;
UPDATE "Callback" c SET creator=CASE WHEN c.version=1 THEN c.actor END,
 "originalDue"=CASE WHEN c.version=1 THEN c.due END, assignee=c.actor,
 "customerId"=l."customerId","propertyId"=l."propertyId","jobId"=j.id
 FROM "Lead" l LEFT JOIN "Job" j ON j."leadId"=l.id WHERE c."leadId"=l.id;
ALTER TABLE "Callback" ENABLE TRIGGER queue_callback;
ALTER TABLE "Callback" ALTER COLUMN reason SET DEFAULT 'Customer requested a callback';

CREATE FUNCTION public.validate_reminder() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW."leadId" IS NOT NULL AND NEW."customerId" IS NULL THEN
   SELECT "customerId","propertyId" INTO NEW."customerId",NEW."propertyId" FROM public."Lead" WHERE id=NEW."leadId";
  END IF;
  NEW.creator:=NEW.actor;
  NEW."originalDue":=NEW.due;
  NEW.assignee:=coalesce(NEW.assignee,NEW.actor);
 ELSIF NEW.version<>OLD.version+1 OR OLD.state NOT IN ('Open','Snoozed')
    OR (NEW.due IS DISTINCT FROM OLD.due AND NEW.operation=OLD.operation)
    OR (NEW."leadId",NEW."teamNoteId",NEW.reason,NEW.note,NEW.creator,NEW."originalDue")
      IS DISTINCT FROM (OLD."leadId",OLD."teamNoteId",OLD.reason,OLD.note,OLD.creator,OLD."originalDue") THEN
  RAISE EXCEPTION 'Stale or invalid reminder change';
 END IF;
 IF NEW."leadId" IS NOT NULL AND NEW.state IN ('Open','Snoozed') AND NOT EXISTS(
  SELECT FROM public."Lead" WHERE id=NEW."leadId" AND status<>'LOST'
  AND "customerId" IS NOT DISTINCT FROM NEW."customerId" AND "propertyId" IS NOT DISTINCT FROM NEW."propertyId")
 OR NEW."propertyId" IS NOT NULL AND NOT EXISTS(
  SELECT FROM public."Property" WHERE id=NEW."propertyId" AND "customerId"=NEW."customerId")
 OR NEW."jobId" IS NOT NULL AND NOT EXISTS(
  SELECT FROM public."Job" WHERE id=NEW."jobId" AND "propertyId"=NEW."propertyId"
  AND "customerId"=NEW."customerId" AND "leadId" IS NOT DISTINCT FROM NEW."leadId")
 OR NEW."visitId" IS NOT NULL AND NOT EXISTS(
  SELECT FROM public."Visit" WHERE id=NEW."visitId" AND "jobId"=NEW."jobId")
 THEN RAISE EXCEPTION 'Mismatched reminder target'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_reminder() FROM PUBLIC;
CREATE TRIGGER validate_reminder BEFORE INSERT OR UPDATE ON "Callback" FOR EACH ROW EXECUTE FUNCTION public.validate_reminder();

CREATE OR REPLACE FUNCTION public.enqueue_callback() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE writer text; change text;
BEGIN
 writer:=CASE WHEN pg_trigger_depth()>1 THEN nullif(current_setting('cleanbury.reminder_actor',true),'') ELSE NEW.actor END;
 change:=CASE
   WHEN TG_OP='INSERT' THEN 'Created'
   WHEN NEW.state='Cancelled' THEN 'Cancelled'
   WHEN NEW.state='Completed' THEN 'Completed'
   WHEN NEW.due<>OLD.due AND NEW.state='Snoozed' THEN 'Snoozed'
   WHEN NEW.operation<>OLD.operation THEN 'Rescheduled'
   WHEN NEW.assignee IS DISTINCT FROM OLD.assignee THEN 'Reassigned'
   WHEN NEW."jobId" IS DISTINCT FROM OLD."jobId" THEN 'Kept with job'
   ELSE 'Linked to customer' END;
 INSERT INTO public."CallbackRevision"("callbackId",version,actor,"actorName","actorRole",assignee,"assignedName",
   due,state,operation,action,"customerId","propertyId","jobId","visitId")
 VALUES (NEW.id,NEW.version,writer,(SELECT name FROM public."User" WHERE id=writer),
   (SELECT role::text FROM public."User" WHERE id=writer),NEW.assignee,(SELECT name FROM public."User" WHERE id=NEW.assignee),
   NEW.due,NEW.state,NEW.operation,change,NEW."customerId",NEW."propertyId",NEW."jobId",NEW."visitId");
 -- Customer-only tasks are internal CRM records with no delivery destination.
 -- Linking or keeping a lead reminder must not replay a previously claimed event.
 IF NEW."leadId" IS NOT NULL AND NEW.state IN ('Open','Snoozed')
    AND (TG_OP='INSERT' OR NEW.operation<>OLD.operation) THEN
  INSERT INTO public."OutboxEvent"("leadId",type,operation,"availableAt")
   VALUES(NEW."leadId",'lead.followup',NEW.operation::text,NEW.due);
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.stop_callbacks() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.status='LOST' THEN
  UPDATE public."Callback" SET state='Cancelled',version=version+1
    WHERE "leadId"=NEW.id AND state IN ('Open','Snoozed');
 ELSIF NEW.status='CONVERTED' AND OLD.status<>'CONVERTED' THEN
  UPDATE public."Callback" SET "customerId"=NEW."customerId","propertyId"=NEW."propertyId",version=version+1
    WHERE "leadId"=NEW.id AND state IN ('Open','Snoozed');
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.claim_callback() RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text,city text,region text,source text,submitted timestamptz,status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT FROM public."WorkerHealth" WHERE destination='MOCK' AND (resume IS NULL OR resume<=now())) THEN RETURN; END IF;
 SELECT o.* INTO e FROM public."OutboxEvent" o JOIN public."Callback" c ON c."leadId"=o."leadId" AND c.operation::text=o.operation
 JOIN public."Lead" l ON l.id=c."leadId"
 WHERE l.status<>'LOST' AND NOT EXISTS (SELECT FROM public."Customer" p WHERE p.id=c."customerId" AND p."archivedAt" IS NOT NULL)
 AND o.type='lead.followup' AND c.state IN ('Open','Snoozed') AND c.due<=now()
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
