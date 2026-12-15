BEGIN;
-- A TEST claim has to match the dedicated, fresh synthetic acceptance.
CREATE FUNCTION public.claim_delivery(dest text, probe uuid) RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text,city text,region text,source text,submitted timestamptz,status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public."OutboxEvent"%ROWTYPE;
BEGIN
 IF dest NOT IN ('MOCK','TEST') OR (dest='TEST')<>(probe IS NOT NULL) THEN RETURN; END IF;
 UPDATE public."WorkerHealth" SET seen=now()
 WHERE destination=dest AND seen < now()-interval '15 seconds';
 IF NOT EXISTS(SELECT FROM public."WorkerHealth" WHERE destination=dest AND (resume IS NULL OR resume<=now())) THEN RETURN; END IF;
 SELECT o.* INTO e FROM public."OutboxEvent" o JOIN public."WebsiteSubmission" w ON w."leadId"=o."leadId"
 JOIN public."Lead" l ON l.id=w."leadId"
 WHERE w.destination=dest AND l.source='website' AND o.type='lead.created' AND o.version=1
 AND o.operation='accept'
 AND (dest='MOCK' OR (l."requestKey"=probe AND w.page='telegram-test.html'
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
-- Older callers may only claim MOCK. Keep both public signatures on one implementation.
CREATE OR REPLACE FUNCTION public.claim_delivery(dest text)
RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT c.event,c.token,c.attempt,c.lead,c.ref,c.service
 FROM public.claim_delivery(dest,NULL::uuid) c
$$;
CREATE OR REPLACE FUNCTION public.claim_ready(dest text)
RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT * FROM public.claim_delivery(dest)
$$;
REVOKE ALL ON FUNCTION public.claim_ready(text),public.claim_delivery(text) FROM PUBLIC;
COMMIT;
