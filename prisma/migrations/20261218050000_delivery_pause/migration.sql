BEGIN;
SET LOCAL lock_timeout = '5s';

-- Keep the destination pause independent of whether this event can retry.
-- The old attempt trigger only saw nextAt (NULL on exhaustion), so even a
-- short 429 on the fifth attempt stopped the whole destination for a day.
CREATE OR REPLACE FUNCTION public.finish_delivery(eid uuid,proof uuid,code text,delay_seconds int,receipt text) RETURNS text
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
 IF code='RATE_LIMIT' THEN
  UPDATE public."WorkerHealth" h
  SET resume=greatest(h.resume,now()+make_interval(secs=>CASE WHEN delay_seconds BETWEEN 1 AND 86401 THEN delay_seconds ELSE 86400 END))
  WHERE h.destination=CASE
   WHEN e.type='lead.followup' THEN 'MOCK'
   WHEN e.type='lead.created' THEN (SELECT s.destination FROM public."WebsiteSubmission" s WHERE s."leadId"=e."leadId")
  END;
 END IF;
 UPDATE public."OutboxEvent" SET state=next_state,"leaseUntil"=NULL,"leaseToken"=NULL,
 "completedAt"=CASE WHEN due IS NULL THEN now() END,"failureCode"=NULLIF(code,'DELIVERED'),
 "availableAt"=coalesce(due,now()) WHERE id=eid;
 RETURN next_state::text;
END $$;
REVOKE ALL ON FUNCTION public.finish_delivery(uuid,uuid,text,int,text) FROM PUBLIC;

-- The verified completion above is the sole writer of RATE_LIMIT results.
DROP TRIGGER pause_after_limit ON public."DeliveryAttempt";
DROP FUNCTION public.pause_destination();
COMMIT;
