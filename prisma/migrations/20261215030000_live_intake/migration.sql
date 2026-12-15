BEGIN;
ALTER TABLE "WebsiteSubmission" DROP CONSTRAINT "WebsiteSubmission_destination_check",
 ADD CONSTRAINT "WebsiteSubmission_destination_check" CHECK(destination IN ('MOCK','TEST','LIVE'));
ALTER TABLE "WorkerHealth" DROP CONSTRAINT "WorkerHealth_destination_check",
 ADD CONSTRAINT "WorkerHealth_destination_check" CHECK(destination IN ('MOCK','TEST','LIVE'));
INSERT INTO "WorkerHealth"(destination,seen) VALUES('LIVE','epoch');
-- Only explicit new website submissions qualify. Never retarget old events.
CREATE OR REPLACE FUNCTION public.claim_delivery(dest text, probe uuid) RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text,city text,region text,source text,submitted timestamptz,status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE;
BEGIN
 IF dest NOT IN ('MOCK','TEST','LIVE') OR (dest='TEST')<>(probe IS NOT NULL) THEN RETURN; END IF;
 UPDATE public."WorkerHealth" SET seen=now()
 WHERE destination=dest AND seen < now()-interval '15 seconds';
 IF NOT EXISTS(SELECT FROM public."WorkerHealth" WHERE destination=dest AND (resume IS NULL OR resume<=now())) THEN RETURN; END IF;
 SELECT o.* INTO e FROM public."OutboxEvent" o JOIN public."WebsiteSubmission" w ON w."leadId"=o."leadId"
 JOIN public."Lead" l ON l.id=w."leadId"
 WHERE w.destination=dest AND l.source='website' AND o.type='lead.created' AND o.version=1
 AND o.operation='accept'
 AND (dest='MOCK' OR (dest='LIVE' AND l."consentVersion"='service-request-v2' AND w.page<>'telegram-test.html') OR (dest='TEST' AND l."requestKey"=probe AND w.page='telegram-test.html'
      AND l."consentVersion"='synthetic-test-v1' AND l."firstName"='Synthetic'
      AND l.email='telegram-test@example.invalid' AND l."requestedCode"='duct'
      AND l.city='Glastonbury' AND l.state='CT' AND l."createdAt">now()-interval '15 minutes'))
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
 RETURN QUERY SELECT e.id,e."leaseToken",e.attempts,l.id,l.reference::text,s.name::text,
  l.city::text,l.state::text,l.source::text,l."createdAt",l.status::text
 FROM public."Lead" l JOIN public."Service" s ON s.code=l."requestedCode" WHERE l.id=e."leadId";
END $$;

REVOKE ALL ON FUNCTION public.claim_delivery(text,uuid) FROM PUBLIC;

CREATE FUNCTION public.delivery_status() RETURNS TABLE(stale boolean, pending bigint, failed bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT (SELECT seen<now()-interval '90 seconds' FROM public."WorkerHealth" WHERE destination='LIVE'),
 count(*) FILTER(WHERE state IN ('PENDING','RETRY_DUE','LEASED') AND o."createdAt"<now()-interval '5 minutes'),
 count(*) FILTER(WHERE state='FAILED')
 FROM public."OutboxEvent" o JOIN public."WebsiteSubmission" w ON w."leadId"=o."leadId"
 WHERE w.destination='LIVE' AND o.type='lead.created'
$$;
REVOKE ALL ON FUNCTION public.delivery_status() FROM PUBLIC;
COMMIT;
