BEGIN;
ALTER TABLE "SecurityEvent" DROP CONSTRAINT known_action, ADD CONSTRAINT known_action CHECK (action IN (
 'bootstrap','invite','accept','cancel','login','logout','recover','reset','enroll','totp','backup',
 'password','revoke','revoke-all','activate','deactivate','role','reset-factor','denied','limit','expired','directory','events',
 'field-detail','field-picture','field-board','field-templates'));

ALTER TABLE "Visit" DROP CONSTRAINT visit_window, ADD CONSTRAINT visit_window CHECK (
 "start"<"end" AND "end"-"start"<=interval '1 day' AND
 "before" BETWEEN 0 AND 240 AND "after" BETWEEN 0 AND 240 AND version>0 AND
 stage IN ('SCHEDULED','CONFIRMED','EN_ROUTE','ARRIVED','IN_PROGRESS','PAUSED','SUBMITTED','COMPLETED','CANCELLED','NO_SHOW') AND
 (stage<>'CANCELLED' OR (cancelled IS NOT NULL AND "cancelledBy" IS NOT NULL AND length(btrim(reason))>0)) AND
 (stage<>'COMPLETED' OR finished IS NOT NULL));

CREATE TABLE "FieldEntry" (
 "visitId" uuid REFERENCES "Visit" ON DELETE RESTRICT, version int CHECK(version>0),
 action text NOT NULL CHECK(action IN ('book','move','transition','draft','photo','submit','approve','changes','reject')),
 actor text NOT NULL, stage text NOT NULL, at timestamptz(3) DEFAULT clock_timestamp() NOT NULL,
 payload jsonb NOT NULL, "requestKey" uuid, digest text,
 PRIMARY KEY("visitId",version), UNIQUE(actor,"requestKey"),
 CHECK(("requestKey" IS NULL)=(digest IS NULL))
);
CREATE TABLE "FieldPhoto" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "visitId" uuid NOT NULL REFERENCES "Visit" ON DELETE RESTRICT,
 actor text NOT NULL, at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 category text NOT NULL CHECK(category IN ('Before','After','Equipment','Damage','Inspection','Other')),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 12 AND 4194304 AND substring(bytes from 9 for 4)='WEBP'::bytea)
);
CREATE INDEX "FieldPhoto_visitId_at_idx" ON "FieldPhoto"("visitId",at);
CREATE TABLE "FieldTemplate" (
 code text, version int CHECK(version>1), actor text NOT NULL, at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 items jsonb NOT NULL CHECK(jsonb_array_length(items) BETWEEN 1 AND 16), PRIMARY KEY(code,version)
);
CREATE TRIGGER field_log BEFORE UPDATE OR DELETE ON "FieldEntry" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER field_media BEFORE UPDATE OR DELETE ON "FieldPhoto" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER field_templates BEFORE UPDATE OR DELETE ON "FieldTemplate" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();

-- Job envelopes have no lead or delivery destination. The lead worker cannot claim them.
ALTER TABLE "OutboxEvent" ALTER COLUMN "leadId" DROP NOT NULL, DROP CONSTRAINT known_event,
 ADD CONSTRAINT known_event CHECK(version=1 AND attempts>=cycle AND (
 ("leadId" IS NOT NULL AND ((type='lead.created' AND operation='accept') OR
 (type='lead.followup' AND operation ~ '^[0-9a-f-]{36}$'))) OR
 ("leadId" IS NULL AND type IN ('job.assigned','job.rescheduled','job.submitted','job.completed')
 AND operation ~ '^[0-9a-f-]{36}:[1-9][0-9]*$' AND state='PENDING' AND attempts=0)));
CREATE UNIQUE INDEX field_operation ON "OutboxEvent"(type,operation) WHERE "leadId" IS NULL;
CREATE FUNCTION public.field_envelope() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item text;
BEGIN
 IF NEW.action IN ('book','move') AND (NEW.payload->>'assigned')::boolean THEN
  INSERT INTO public."OutboxEvent"(type,operation) VALUES ('job.assigned',NEW."visitId"::text||':'||NEW.version);
 END IF;
 item := CASE WHEN NEW.action='move' AND (NEW.payload->>'moved')::boolean THEN 'job.rescheduled'
              WHEN NEW.action='submit' THEN 'job.submitted'
              WHEN NEW.action='approve' THEN 'job.completed' END;
 IF item IS NOT NULL THEN
  INSERT INTO public."OutboxEvent"(type,operation) VALUES (item,NEW."visitId"::text||':'||NEW.version);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.field_envelope() FROM PUBLIC;
CREATE TRIGGER field_outbox AFTER INSERT ON "FieldEntry" FOR EACH ROW EXECUTE FUNCTION public.field_envelope();
COMMIT;
