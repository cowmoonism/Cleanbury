BEGIN;
SET LOCAL lock_timeout = '5s';

-- RC1 API proposals always carry positive cents. A recorded decision must
-- include the customer's response evidence. Stop on conflicting history.
ALTER TABLE "WorkAddition"
 ADD CONSTRAINT addition_proposal CHECK (
   cents > 0 AND body ~ '[^[:space:]]' AND actor ~ '[^[:space:]]'
 ),
 ADD CONSTRAINT addition_decision CHECK (
   (decision='Proposed' AND evidence IS NULL)
   OR (decision IN ('Approved','Declined') AND evidence IS NOT NULL AND evidence ~ '[^[:space:]]')
 ),
 ADD CONSTRAINT addition_performer CHECK (
   "performedBy" IS NULL OR "performedBy" ~ '[^[:space:]]'
 );
COMMIT;
