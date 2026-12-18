BEGIN;
SET LOCAL lock_timeout = '5s';
-- Existing identities only. Never manufacture an amount, alter a prior revision,
-- activate an archived service or overwrite a scheduled revision.
INSERT INTO "ServicePrice" ("serviceCode","effectiveFrom",kind,cents)
SELECT s.code, CURRENT_TIMESTAMP(3), 'QUOTE', NULL
FROM "Service" s
WHERE s.code IN ('blower','chimney-repair','coil','commercial-duct','dryer-install','dryer-repair','duct-repair','fireplace','hvac','inspection','residential-duct','uv')
  AND NOT EXISTS (SELECT FROM "ServicePrice" p WHERE p."serviceCode" = s.code);

-- Keep the immutable JobLine baseline. Each decision appends the full previous
-- order quote. Finance permissions stay outside the Owner desk.
CREATE FUNCTION public.guard_order_quote() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE prior jsonb := COALESCE(OLD.provisional->'history','[]'::jsonb);
        changes jsonb := NEW.provisional->'history';
BEGIN
  IF OLD.stage NOT IN ('OPEN','IN_PROGRESS') OR NEW.stage NOT IN ('OPEN','IN_PROGRESS')
     OR EXISTS (SELECT FROM public."FinanceDoc" WHERE "jobId" = OLD.id
                OR "jobId" = (NEW.provisional->>'previousJob')::uuid)
     OR (OLD.provisional IS NOT NULL AND (
       NEW.revision <> OLD.revision + 1
       OR jsonb_typeof(changes) IS DISTINCT FROM 'array'
       OR jsonb_array_length(changes) <> jsonb_array_length(prior) + 1
       OR (changes - (-1)) IS DISTINCT FROM prior
       OR (changes->-1->'before') IS DISTINCT FROM (OLD.provisional - 'history')
     )) THEN
    RAISE EXCEPTION 'Frozen commercial history' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_order_quote() FROM PUBLIC;
CREATE TRIGGER preserve_order_quotes BEFORE UPDATE OF provisional ON "Job"
FOR EACH ROW WHEN (OLD.provisional IS DISTINCT FROM NEW.provisional)
EXECUTE FUNCTION public.guard_order_quote();
COMMIT;
