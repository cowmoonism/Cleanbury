BEGIN;
CREATE TABLE "WorkerHealth" (
  destination varchar(12) PRIMARY KEY CHECK(destination IN ('MOCK','TEST')),
  seen timestamptz(3) NOT NULL DEFAULT now(),
  resume timestamptz(3)
);
INSERT INTO "WorkerHealth"(destination,seen) VALUES ('MOCK','epoch'),('TEST','epoch');
ALTER FUNCTION public.claim_delivery(text) RENAME TO claim_ready;
REVOKE ALL ON FUNCTION public.claim_ready(text) FROM PUBLIC;
CREATE FUNCTION public.claim_delivery(dest text) RETURNS TABLE(event uuid,token uuid,attempt int,lead uuid,ref text,service text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE public."WorkerHealth" SET seen=now()
 WHERE destination=dest AND seen < now()-interval '15 seconds';
 IF NOT EXISTS(SELECT FROM public."WorkerHealth" WHERE destination=dest AND (resume IS NULL OR resume<=now())) THEN RETURN; END IF;
 RETURN QUERY SELECT * FROM public.claim_ready(dest);
END $$;
REVOKE ALL ON FUNCTION public.claim_delivery(text) FROM PUBLIC;

-- A retry_after response applies to all instances using this destination.
CREATE FUNCTION public.pause_destination() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.reason='RATE_LIMIT' THEN
  UPDATE public."WorkerHealth" h SET resume=greatest(h.resume,coalesce(NEW."nextAt",now()+interval '1 day'))
  FROM public."WebsiteSubmission" s JOIN public."OutboxEvent" o ON o."leadId"=s."leadId"
  WHERE h.destination=s.destination AND o.id=NEW."eventId";
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER pause_after_limit AFTER UPDATE OF reason ON "DeliveryAttempt"
 FOR EACH ROW EXECUTE FUNCTION public.pause_destination();
COMMIT;
