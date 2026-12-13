BEGIN;
CREATE INDEX outbox_due ON "OutboxEvent" ("availableAt", id)
  WHERE state IN ('PENDING','RETRY_DUE');
CREATE INDEX outbox_expired ON "OutboxEvent" ("leaseUntil", id)
  WHERE state = 'LEASED';
COMMIT;
