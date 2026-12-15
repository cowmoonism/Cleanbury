BEGIN;
ALTER TABLE "SecurityEvent" DROP CONSTRAINT known_action, ADD CONSTRAINT known_action CHECK (action IN (
 'bootstrap','invite','accept','cancel','login','logout','recover','reset','enroll','totp','backup',
 'password','revoke','revoke-all','activate','deactivate','role','reset-factor','denied','limit','expired','directory','events',
 'field-detail','field-picture','field-board','field-templates','finance-list','finance-detail','finance-pdf','finance-options'));
CREATE TABLE "FinanceDoc"(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), number text UNIQUE NOT NULL, kind text NOT NULL,
 "jobId" uuid NOT NULL REFERENCES "Job" ON DELETE RESTRICT,
 "sourceId" uuid UNIQUE REFERENCES "FinanceDoc" ON DELETE RESTRICT,
 state text NOT NULL, version int NOT NULL DEFAULT 1 CHECK(version>0),
 created timestamptz(3) NOT NULL DEFAULT now(), due text NOT NULL, issued text,
 total int NOT NULL CHECK(total BETWEEN 1 AND 999999999), paid int NOT NULL DEFAULT 0 CHECK(paid BETWEEN 0 AND total),
 snapshot jsonb NOT NULL,
 CHECK((kind='ESTIMATE' AND "sourceId" IS NULL AND state IN ('DRAFT','PENDING','APPROVED','SENT','ACCEPTED','DECLINED','CANCELLED','CONVERTED') AND paid=0 AND issued IS NULL)
 OR (kind='INVOICE' AND "sourceId" IS NOT NULL AND state IN ('DRAFT','ISSUED','VOID')
 AND (state='ISSUED' OR paid=0) AND (state='DRAFT')=(issued IS NULL))),
 CHECK(due=to_char(due::date,'YYYY-MM-DD') AND (issued IS NULL OR (issued=to_char(issued::date,'YYYY-MM-DD') AND due>=issued))),
 CHECK((snapshot->>'currency'='USD' AND (snapshot->>'total')::integer=total AND jsonb_array_length(snapshot->'lines') BETWEEN 1 AND 12) IS TRUE)
);
CREATE INDEX "FinanceDoc_jobId_kind_idx" ON "FinanceDoc"("jobId",kind);
CREATE TABLE "FinanceEvent"(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),"docId" uuid NOT NULL REFERENCES "FinanceDoc" ON DELETE RESTRICT, actor text NOT NULL,
 operation text NOT NULL, reason text NOT NULL, at timestamptz(3) NOT NULL DEFAULT now(),
 version int NOT NULL,"requestKey" uuid NOT NULL,digest text NOT NULL,snapshot jsonb NOT NULL,
 UNIQUE("docId",version),UNIQUE(actor,"requestKey")
);
CREATE TABLE "PaymentEntry"(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),number text NOT NULL UNIQUE,"docId" uuid NOT NULL REFERENCES "FinanceDoc" ON DELETE RESTRICT,
 actor text NOT NULL, day text NOT NULL CHECK(day=to_char(day::date,'YYYY-MM-DD')),amount int NOT NULL CHECK(amount>0),
 kind text NOT NULL CHECK(kind IN ('PAYMENT','REFUND','REVERSAL')),
 method text NOT NULL CHECK(method IN ('Cash','Check','Credit Card','Debit Card','ACH','Zelle','Other')),
 reference text NOT NULL UNIQUE CHECK(reference ~ '^[A-Z][A-Z0-9-]{2,39}$' AND reference !~ '[0-9]{7}'),
 note text NOT NULL, original uuid REFERENCES "PaymentEntry" ON DELETE RESTRICT, at timestamptz(3) NOT NULL DEFAULT now(),
 CHECK((kind='PAYMENT')=(original IS NULL)));
CREATE INDEX "PaymentEntry_docId_at_idx" ON "PaymentEntry"("docId",at);
CREATE TABLE "ServiceReservation"(recommendation text UNIQUE,"jobId" uuid NOT NULL,code text NOT NULL,"estimateId" uuid NOT NULL REFERENCES "FinanceDoc" ON DELETE RESTRICT,
 PRIMARY KEY("jobId",code),FOREIGN KEY("jobId",code) REFERENCES "JobLine"("jobId","serviceCode") ON DELETE RESTRICT);
CREATE TABLE "FinanceTax"("requestKey" uuid NOT NULL UNIQUE,digest text NOT NULL,id uuid PRIMARY KEY DEFAULT gen_random_uuid(),region text NOT NULL CHECK(region IN ('CT','MA','RI')),
 bps int NOT NULL CHECK(bps BETWEEN 0 AND 10000),at timestamptz(3) NOT NULL DEFAULT now(),actor text NOT NULL,note text NOT NULL);
CREATE FUNCTION public.protect_document() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE item jsonb; subtotal bigint:=0; s public."FinanceDoc"%ROWTYPE;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.state<>'DRAFT' OR NEW.version<>1 OR NEW.paid<>0 THEN RAISE EXCEPTION 'Draft required'; END IF;
  IF NEW.kind='INVOICE' THEN
   SELECT * INTO STRICT s FROM public."FinanceDoc" WHERE id=NEW."sourceId" FOR UPDATE;
   IF s."jobId"<>NEW."jobId" OR s.state NOT IN ('CONVERTED','VOID') OR s.total<>NEW.total OR (NEW.snapshot-'terms'-'notes'-'billing') IS DISTINCT FROM (s.snapshot-'terms'-'notes'-'billing')
    THEN RAISE EXCEPTION 'Invalid source'; END IF;
  END IF;
 ELSE
  IF (OLD.number,OLD.kind,OLD."jobId",OLD."sourceId",OLD.created) IS DISTINCT FROM (NEW.number,NEW.kind,NEW."jobId",NEW."sourceId",NEW.created)
    OR NEW.version<>OLD.version+1 OR (OLD.state<>'DRAFT' AND (OLD.snapshot,OLD.total,OLD.due) IS DISTINCT FROM (NEW.snapshot,NEW.total,NEW.due))
    OR (OLD.kind='INVOICE' AND (OLD.snapshot-'terms'-'notes'-'billing') IS DISTINCT FROM (NEW.snapshot-'terms'-'notes'-'billing')) OR (OLD.issued IS NOT NULL AND NEW.issued IS DISTINCT FROM OLD.issued)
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
  IF ((item->>'qty')::int BETWEEN 1 AND 999 AND (item->>'unit')::int>0 AND
   (item->>'qty')::bigint*(item->>'unit')::bigint=(item->>'amount')::bigint) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid line'; END IF;
  subtotal:=subtotal+(item->>'amount')::bigint;
 END LOOP;
 IF (subtotal=(NEW.snapshot->>'subtotal')::bigint AND (NEW.snapshot->>'discount')::bigint BETWEEN 0 AND (subtotal+5)/10 AND
  (NEW.snapshot->>'tax')::bigint>=0 AND (NEW.snapshot->>'fees')::bigint>=0 AND
  subtotal-(NEW.snapshot->>'discount')::bigint+(NEW.snapshot->>'tax')::bigint+(NEW.snapshot->>'fees')::bigint=NEW.total) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid total'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_document BEFORE INSERT OR UPDATE ON "FinanceDoc" FOR EACH ROW EXECUTE FUNCTION public.protect_document();
CREATE FUNCTION public.verify_balance() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE d public."FinanceDoc"%ROWTYPE; k uuid;
BEGIN
 IF TG_TABLE_NAME='FinanceDoc' THEN k:=NEW.id; ELSE k:=NEW."docId"; END IF;
 SELECT * INTO STRICT d FROM public."FinanceDoc" WHERE id=k FOR UPDATE;
 IF d.paid<>(SELECT coalesce(sum(CASE WHEN kind='PAYMENT' THEN amount ELSE -amount END),0) FROM public."PaymentEntry" WHERE "docId"=k)
 OR NOT EXISTS(SELECT FROM public."FinanceEvent" WHERE "docId"=k AND version=d.version) THEN RAISE EXCEPTION 'Unbalanced document'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER document_balance AFTER INSERT OR UPDATE ON "FinanceDoc" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_balance();
CREATE CONSTRAINT TRIGGER payment_balance AFTER INSERT ON "PaymentEntry" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_balance();
CREATE FUNCTION public.check_payment() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE d public."FinanceDoc"%ROWTYPE; p public."PaymentEntry"%ROWTYPE; used bigint;
BEGIN
 SELECT * INTO STRICT d FROM public."FinanceDoc" WHERE id=NEW."docId" FOR UPDATE;
 IF d.state<>'ISSUED' OR NEW.day<d.issued OR NEW.day>to_char(now() AT TIME ZONE 'America/New_York','YYYY-MM-DD') THEN RAISE EXCEPTION 'Not payable'; END IF;
 IF NEW.original IS NOT NULL THEN
 SELECT * INTO STRICT p FROM public."PaymentEntry" WHERE id=NEW.original;
 SELECT coalesce(sum(amount),0) INTO used FROM public."PaymentEntry" WHERE original=p.id;
 IF p."docId"<>d.id OR p.kind<>'PAYMENT' OR p.method<>NEW.method OR NEW.day<p.day OR NEW.amount+used>p.amount OR (NEW.kind='REVERSAL' AND NEW.amount+used<>p.amount) THEN RAISE EXCEPTION 'Invalid adjustment'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payment_guard BEFORE INSERT ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION public.check_payment();
CREATE TRIGGER payment_history BEFORE UPDATE OR DELETE ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER finance_history BEFORE UPDATE OR DELETE ON "FinanceEvent" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER finance_tax BEFORE UPDATE OR DELETE ON "FinanceTax" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TRIGGER reservation_history BEFORE UPDATE OR DELETE ON "ServiceReservation" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
ALTER TABLE "OutboxEvent" DROP CONSTRAINT known_event, ADD CONSTRAINT known_event CHECK(version=1 AND attempts>=cycle AND (
 ("leadId" IS NOT NULL AND ((type='lead.created' AND operation='accept') OR (type='lead.followup' AND operation ~ '^[0-9a-f-]{36}$'))) OR
 ("leadId" IS NULL AND type IN ('job.assigned','job.rescheduled','job.submitted','job.completed','estimate.created','estimate.accepted','invoice.issued','payment.recorded','invoice.paid','invoice.overdue')
 AND operation ~ '^[0-9a-f-]{36}:[1-9][0-9]*$' AND state='PENDING' AND attempts=0)));

CREATE FUNCTION public.finance_envelope() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item text; d public."FinanceDoc"%ROWTYPE;
BEGIN
 SELECT * INTO STRICT d FROM public."FinanceDoc" WHERE id=NEW."docId";
 IF NEW.version<>d.version OR NEW.snapshot IS DISTINCT FROM to_jsonb(d) THEN RAISE EXCEPTION 'Invalid audit snapshot'; END IF;
 item:=CASE NEW.operation WHEN 'create' THEN 'estimate.created' WHEN 'accept' THEN 'estimate.accepted'
 WHEN 'issue' THEN 'invoice.issued' WHEN 'pay' THEN 'payment.recorded' END;
 IF item IS NOT NULL THEN
 INSERT INTO public."OutboxEvent"(type,operation) VALUES(item,d.id::text||':'||d.version);
 IF NEW.operation='pay' AND d.total=d.paid THEN
 INSERT INTO public."OutboxEvent"(type,operation) VALUES('invoice.paid',d.id::text||':'||d.version);
 END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.finance_envelope() FROM PUBLIC;
CREATE TRIGGER finance_outbox AFTER INSERT ON "FinanceEvent" FOR EACH ROW EXECUTE FUNCTION public.finance_envelope();
CREATE FUNCTION public.observe_overdue() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int;
BEGIN
 INSERT INTO public."OutboxEvent"(type,operation)
 SELECT 'invoice.overdue',id::text||':1' FROM public."FinanceDoc"
 WHERE state='ISSUED' AND paid<total AND due<to_char(now() AT TIME ZONE 'America/New_York','YYYY-MM-DD')
 ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.observe_overdue() FROM PUBLIC;
COMMIT;
