BEGIN;
SET LOCAL lock_timeout = '5s';
-- Bind future MOCK commands to the reviewed contact. Existing commands have no
-- evidence of that review and are superseded if an operator resumes them.
ALTER TABLE public."FinanceDelivery" ADD COLUMN "recipientStamp" text;
ALTER TABLE public."DocumentAttempt" DROP CONSTRAINT "DocumentAttempt_state_check",
 ADD CONSTRAINT "DocumentAttempt_state_check"
 CHECK(state IN ('QUEUED','SIMULATED','RETRY','FAILED','SUPERSEDED','CANCELLED'));
COMMIT;
