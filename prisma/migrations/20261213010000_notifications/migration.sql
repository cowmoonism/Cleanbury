BEGIN;
-- Legacy acceptance keeps exactly one event. Future producers must supply an operation key.
ALTER TABLE "OutboxEvent" ADD COLUMN operation varchar(64) NOT NULL DEFAULT 'accept',
 ADD COLUMN cycle integer NOT NULL DEFAULT 0 CHECK(cycle BETWEEN 0 AND 5),
 DROP CONSTRAINT known_event,
 ADD CONSTRAINT known_event CHECK (version=1 AND attempts>=cycle AND
 ((type='lead.created' AND operation='accept') OR (type='lead.followup' AND operation ~ '^[0-9a-f-]{36}$')));
CREATE UNIQUE INDEX "OutboxEvent_leadId_type_operation_key" ON "OutboxEvent"("leadId",type,operation);
DROP INDEX "OutboxEvent_leadId_type_key";
CREATE TABLE "WebsiteSubmission" (
 "leadId" uuid PRIMARY KEY REFERENCES "Lead"(id) ON DELETE RESTRICT,
 page varchar(96) NOT NULL CHECK(page ~ '^[a-z0-9-]+[.]html$'),
 destination varchar(12) NOT NULL CHECK(destination IN ('MOCK','TEST')),
 property varchar(500)
);
CREATE TRIGGER immutable_web BEFORE UPDATE OR DELETE ON "WebsiteSubmission" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE TABLE "DeliveryAttempt" (
 "eventId" uuid NOT NULL REFERENCES "OutboxEvent"(id) ON DELETE RESTRICT,
 number int NOT NULL CHECK(number>0), started timestamptz(3) NOT NULL DEFAULT now(), finished timestamptz(3),
 outcome varchar(16) NOT NULL DEFAULT 'LEASED' CHECK(outcome IN ('LEASED','FAILED','DELIVERED','RETRY_DUE','AMBIGUOUS')),
 reason varchar(40) CHECK(reason IN ('RATE_LIMIT','UNAVAILABLE','TIMEOUT','DENIED','AMBIGUOUS')),
 "messageId" varchar(24), "nextAt" timestamptz(3), PRIMARY KEY("eventId",number),
 CHECK ((finished IS NULL)=(outcome='LEASED'))
);
CREATE TABLE "DeliveryRetry" (
 "eventId" uuid NOT NULL REFERENCES "OutboxEvent"(id) ON DELETE RESTRICT,
 "afterAttempt" int NOT NULL, actor text NOT NULL, correlation uuid UNIQUE NOT NULL,
 "createdAt" timestamptz(3) NOT NULL DEFAULT now(), PRIMARY KEY("eventId","afterAttempt")
);
CREATE TABLE "IntakeWindow" (bucket text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL);
CREATE FUNCTION public.intake_hit(k text,cap int) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int;
BEGIN
 IF length(k)>70 OR cap NOT BETWEEN 1 AND 300 THEN RETURN false; END IF;
 DELETE FROM public."IntakeWindow" WHERE expires<=now();
 INSERT INTO public."IntakeWindow" AS t VALUES(k,1,now()+interval '1 minute')
 ON CONFLICT(bucket) DO UPDATE SET hits=least(t.hits+1,301) RETURNING hits INTO n;
 RETURN n<=cap;
END $$;

CREATE OR REPLACE FUNCTION public.require_acceptance() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.source='manual' THEN
   IF current_user <> 'cb_crm' OR NOT EXISTS (SELECT FROM public."Activity" WHERE target=NEW.id AND entity='leads' AND action='created' AND success)
   THEN RAISE EXCEPTION 'Incomplete staff operation' USING ERRCODE='23514'; END IF;
 ELSIF NOT EXISTS (SELECT FROM public."OutboxEvent" WHERE "leadId"=NEW.id AND type='lead.created')
   OR NOT EXISTS (SELECT FROM public."AuditEvent" WHERE "leadId"=NEW.id AND action='lead.accepted')
   OR (NEW.source='website' AND (NEW."consentAt" IS NULL OR NOT EXISTS (SELECT FROM public."WebsiteSubmission" WHERE "leadId"=NEW.id))) THEN
   RAISE EXCEPTION 'Incomplete acceptance' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;

-- The worker can see only a reference, catalog name and authorization-gated link target.
CREATE FUNCTION public.claim_delivery(dest text) RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE;
BEGIN
 SELECT o.* INTO e FROM public."OutboxEvent" o JOIN public."WebsiteSubmission" w ON w."leadId"=o."leadId"
 JOIN public."Lead" l ON l.id=w."leadId"
 WHERE w.destination=dest AND l.source='website' AND o.type='lead.created' AND o.version=1
 AND ((o.state IN ('PENDING','RETRY_DUE') AND o."availableAt"<=now()) OR
 (o.state='LEASED' AND o."leaseUntil"<=now()))
 ORDER BY o."availableAt",o.id LIMIT 1 FOR UPDATE OF o SKIP LOCKED;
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
 RETURN QUERY SELECT e.id,e."leaseToken",e.attempts,l.id,l.reference::text,s.name::text
 FROM public."Lead" l JOIN public."Service" s ON s.code=l."requestedCode" WHERE l.id=e."leadId";
END $$;

CREATE FUNCTION public.finish_delivery(eid uuid,proof uuid,code text,delay_seconds int,receipt text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE; next_state public."DeliveryState"; due timestamptz;
BEGIN
 SELECT * INTO e FROM public."OutboxEvent" WHERE id=eid AND state='LEASED' AND "leaseToken"=proof
 AND "leaseUntil">clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'STALE'; END IF;
 IF code='DELIVERED' AND receipt ~ '^[1-9][0-9]{0,19}$' THEN next_state:='DELIVERED';
 ELSIF code IN ('RATE_LIMIT','UNAVAILABLE') AND e.cycle<5 AND delay_seconds BETWEEN 1 AND 86400 THEN
  next_state:='RETRY_DUE'; due:=now()+make_interval(secs=>delay_seconds);
 ELSIF code IN ('DENIED','AMBIGUOUS','TIMEOUT','RATE_LIMIT','UNAVAILABLE') THEN next_state:='FAILED';
 ELSE RAISE EXCEPTION 'Invalid result'; END IF;
 UPDATE public."DeliveryAttempt" SET finished=now(),outcome=CASE WHEN code IN ('TIMEOUT','AMBIGUOUS') THEN 'AMBIGUOUS' ELSE next_state::text END,
 reason=NULLIF(code,'DELIVERED'),"messageId"=CASE WHEN next_state='DELIVERED' THEN receipt END,"nextAt"=due
 WHERE "eventId"=eid AND number=e.attempts AND finished IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing attempt'; END IF;
 UPDATE public."OutboxEvent" SET state=next_state,"leaseUntil"=NULL,"leaseToken"=NULL,
 "completedAt"=CASE WHEN due IS NULL THEN now() END,"failureCode"=NULLIF(code,'DELIVERED'),
 "availableAt"=coalesce(due,now()) WHERE id=eid;
 RETURN next_state::text;
END $$;

CREATE FUNCTION public.retry_delivery(eid uuid,staff_id text,request_id uuid,expected int) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int;
BEGIN
 IF NOT EXISTS(SELECT FROM public."User" WHERE id=staff_id AND enabled AND role='OWNER' AND "twoFactorEnabled") THEN RETURN false; END IF;
 UPDATE public."OutboxEvent" o SET state='PENDING',cycle=0,"completedAt"=NULL,"availableAt"=now(),"failureCode"=NULL
 FROM public."WebsiteSubmission" w WHERE o.id=eid AND o."leadId"=w."leadId" AND o.state='FAILED'
 AND o.type='lead.created' AND o.attempts=expected RETURNING o.attempts INTO n;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public."DeliveryRetry"("eventId","afterAttempt",actor,correlation) VALUES(eid,n,staff_id,request_id);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.claim_delivery(text), public.finish_delivery(uuid,uuid,text,int,text),
 public.retry_delivery(uuid,text,uuid,int),public.intake_hit(text,int) FROM PUBLIC;
COMMIT;
