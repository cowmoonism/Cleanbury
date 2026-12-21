BEGIN;
SET LOCAL lock_timeout = '5s';
-- Only committed documents consume a sample number. Historical identifiers stay intact.
CREATE TABLE "DocumentNumber" (
 series text NOT NULL CHECK(series IN ('EST','INV','RCT','ADJ')),
 year int NOT NULL CHECK(year BETWEEN 1900 AND 2199),
 ordinal int NOT NULL CHECK(ordinal>0),
 PRIMARY KEY (series,year,ordinal)
);
CREATE TRIGGER preserve_document_number BEFORE UPDATE OR DELETE ON "DocumentNumber"
 FOR EACH ROW EXECUTE FUNCTION public.keep_revision();

-- A delivery request is immutable. Historical RC1 MOCK rows are never auto-enqueued.
CREATE TABLE "DocumentAttempt" (
 "deliveryId" uuid NOT NULL REFERENCES "FinanceDelivery"(id) ON DELETE RESTRICT,
 attempt int NOT NULL CHECK(attempt BETWEEN 0 AND 3),
 state text NOT NULL CHECK(state IN ('QUEUED','SIMULATED','RETRY','FAILED','SUPERSEDED')),
 at timestamptz(3) NOT NULL DEFAULT now(),
 PRIMARY KEY ("deliveryId",attempt),
 CHECK((attempt=0)=(state='QUEUED'))
);
CREATE TRIGGER preserve_attempt BEFORE UPDATE OR DELETE ON "DocumentAttempt"
 FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
COMMIT;
