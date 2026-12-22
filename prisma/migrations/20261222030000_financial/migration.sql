BEGIN;
SET LOCAL lock_timeout='5s';

ALTER TABLE "FinanceDoc"
 ADD COLUMN "customerId" uuid REFERENCES "Customer" ON DELETE RESTRICT,
 ADD COLUMN "propertyId" uuid,
 ADD COLUMN "ownerOnly" boolean NOT NULL DEFAULT false,
 ALTER COLUMN "jobId" DROP NOT NULL,
 ADD FOREIGN KEY ("customerId","propertyId") REFERENCES "Property" ("customerId",id) ON DELETE RESTRICT;

-- Backfill scope only. The exclusive DDL lock prevents concurrent writers.
-- Leave audit records, versions, amounts and document JSON exactly as issued.
ALTER TABLE "FinanceDoc" DISABLE TRIGGER guard_document;
UPDATE "FinanceDoc" d SET "customerId"=j."customerId","propertyId"=j."propertyId"
 FROM "Job" j WHERE j.id=d."jobId";
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
ALTER TABLE "FinanceDoc" ENABLE TRIGGER guard_document;
ALTER TABLE "FinanceDoc" ALTER COLUMN "customerId" SET NOT NULL;
CREATE INDEX "FinanceDoc_customerId_kind_idx" ON "FinanceDoc"("customerId",kind);
CREATE UNIQUE INDEX "FinanceDoc_job_origin" ON "FinanceDoc"("jobId")
 WHERE kind='INVOICE' AND "sourceId" IS NULL AND "jobId" IS NOT NULL;

-- Identify the two original unnamed CHECKs by their expressions.
DO $$
DECLARE lifecycle name; lines name;
BEGIN
 SELECT conname INTO STRICT lifecycle FROM pg_constraint WHERE conrelid='"FinanceDoc"'::regclass
 AND contype='c' AND pg_get_constraintdef(oid) LIKE '%sourceId%';
 SELECT conname INTO STRICT lines FROM pg_constraint WHERE conrelid='"FinanceDoc"'::regclass
 AND contype='c' AND pg_get_constraintdef(oid) LIKE '%jsonb_array_length%';
 EXECUTE format('ALTER TABLE "FinanceDoc" DROP CONSTRAINT %I, DROP CONSTRAINT %I',lifecycle,lines);
END $$;
ALTER TABLE "FinanceDoc" ADD CONSTRAINT financial_lifecycle CHECK (
 ("jobId" IS NOT NULL OR "ownerOnly") AND (
 (kind='ESTIMATE' AND "sourceId" IS NULL AND state IN ('DRAFT','PENDING','APPROVED','SENT','ACCEPTED','DECLINED','CANCELLED','CONVERTED') AND paid=0 AND issued IS NULL)
 OR (kind='INVOICE' AND ("ownerOnly" OR "sourceId" IS NOT NULL) AND state IN ('DRAFT','ISSUED','VOID')
 AND (state='ISSUED' OR paid=0) AND (state='DRAFT')=(issued IS NULL)))),
 ADD CONSTRAINT financial_snapshot CHECK (
 (snapshot->>'currency'='USD' AND (snapshot->>'total')::integer=total AND jsonb_array_length(snapshot->'lines') BETWEEN 1 AND 60) IS TRUE);

CREATE OR REPLACE FUNCTION public.protect_document() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE item jsonb; subtotal bigint:=0; s public."FinanceDoc"%ROWTYPE;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.state<>'DRAFT' OR NEW.version<>1 OR NEW.paid<>0 THEN RAISE EXCEPTION 'Draft required'; END IF;
  IF NEW."jobId" IS NOT NULL AND NOT EXISTS (
   SELECT FROM public."Job" WHERE id=NEW."jobId" AND "customerId"=NEW."customerId" AND "propertyId"=NEW."propertyId"
   AND (NOT NEW."ownerOnly" OR stage='COMPLETED'))
   THEN RAISE EXCEPTION 'Invalid job scope'; END IF;
  IF NEW."sourceId" IS NOT NULL THEN
   SELECT * INTO STRICT s FROM public."FinanceDoc" WHERE id=NEW."sourceId" FOR UPDATE;
   IF (s."jobId",s."customerId",s."propertyId",s."ownerOnly") IS DISTINCT FROM
      (NEW."jobId",NEW."customerId",NEW."propertyId",NEW."ownerOnly")
    OR s.state NOT IN ('CONVERTED','VOID') OR s.total<>NEW.total OR (NEW.snapshot-'terms'-'notes'-'billing') IS DISTINCT FROM (s.snapshot-'terms'-'notes'-'billing')
    THEN RAISE EXCEPTION 'Invalid source'; END IF;
  END IF;
 ELSE
  IF (OLD.number,OLD.kind,OLD."jobId",OLD."sourceId",OLD.created,OLD."customerId",OLD."propertyId",OLD."ownerOnly") IS DISTINCT FROM
     (NEW.number,NEW.kind,NEW."jobId",NEW."sourceId",NEW.created,NEW."customerId",NEW."propertyId",NEW."ownerOnly")
    OR NEW.version<>OLD.version+1 OR (OLD.state<>'DRAFT' AND (OLD.snapshot,OLD.total,OLD.due) IS DISTINCT FROM (NEW.snapshot,NEW.total,NEW.due))
    OR (OLD.kind='INVOICE' AND (OLD."sourceId" IS NOT NULL OR OLD."jobId" IS NOT NULL OR NEW.state<>'DRAFT')
       AND (OLD.snapshot-'terms'-'notes'-'billing') IS DISTINCT FROM (NEW.snapshot-'terms'-'notes'-'billing'))
    OR (OLD.issued IS NOT NULL AND NEW.issued IS DISTINCT FROM OLD.issued)
    OR NOT (CASE OLD.state
    WHEN 'DRAFT' THEN NEW.state IN ('DRAFT','PENDING','CANCELLED','ISSUED')
    WHEN 'PENDING' THEN NEW.state IN ('DRAFT','APPROVED','CANCELLED')
    WHEN 'APPROVED' THEN NEW.state IN ('SENT','ACCEPTED','DECLINED','CANCELLED','DRAFT')
    WHEN 'SENT' THEN NEW.state IN ('ACCEPTED','DECLINED','CANCELLED','DRAFT')
    WHEN 'ACCEPTED' THEN NEW.state='CONVERTED'
    WHEN 'ISSUED' THEN NEW.state IN ('ISSUED','VOID')
    ELSE false END)
    THEN RAISE EXCEPTION 'Frozen document or invalid transition'; END IF;
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(NEW.snapshot->'lines') LOOP
  IF ((item->>'qty')::numeric BETWEEN 0.001 AND 999 AND scale((item->>'qty')::numeric)<=3 AND (item->>'unit')::int>0 AND
   (item->>'amount')::bigint>0 AND round((item->>'qty')::numeric*(item->>'unit')::int)=(item->>'amount')::bigint) IS NOT TRUE
   THEN RAISE EXCEPTION 'Invalid line'; END IF;
  subtotal:=subtotal+(item->>'amount')::bigint;
 END LOOP;
 IF (subtotal=(NEW.snapshot->>'subtotal')::bigint AND subtotal<=999999999
  AND (NEW.snapshot->>'discount')::bigint BETWEEN 0 AND (subtotal+5)/10 AND
  (NEW.snapshot->>'tax')::bigint>=0 AND (NEW.snapshot->>'fees')::bigint>=0 AND
  subtotal-(NEW.snapshot->>'discount')::bigint+(NEW.snapshot->>'tax')::bigint+(NEW.snapshot->>'fees')::bigint=NEW.total) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid total'; END IF;
 RETURN NEW;
END $$;

ALTER TABLE "PaymentEntry" ADD COLUMN "totalPaid" int CHECK ("totalPaid" BETWEEN 0 AND 999999999);
CREATE FUNCTION public.receipt_balance() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE net int;
BEGIN
 SELECT paid + CASE WHEN NEW.kind='PAYMENT' THEN NEW.amount ELSE -NEW.amount END INTO STRICT net
 FROM public."FinanceDoc" WHERE id=NEW."docId" FOR UPDATE;
 NEW."totalPaid":=net;
 RETURN NEW;
END $$;
CREATE TRIGGER receipt_balance BEFORE INSERT ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION public.receipt_balance();

CREATE TABLE "FinanceDelivery" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "docId" uuid NOT NULL, version int NOT NULL,
 document text NOT NULL, attempt int NOT NULL CHECK (attempt BETWEEN 1 AND 100),
 actor text NOT NULL, "requestKey" uuid NOT NULL UNIQUE, digest text NOT NULL, reason text NOT NULL,
 at timestamptz(3) NOT NULL DEFAULT now(), outcome text NOT NULL DEFAULT 'MOCK' CHECK (outcome='MOCK'),
 FOREIGN KEY ("docId",version) REFERENCES "FinanceEvent"("docId",version) ON DELETE RESTRICT,
 UNIQUE ("docId",version,document,attempt)
);
CREATE TRIGGER delivery_history BEFORE UPDATE OR DELETE ON "FinanceDelivery" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();

COMMIT;
