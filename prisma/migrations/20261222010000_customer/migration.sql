BEGIN;

-- A note has exactly one source. Converting a lead only changes its existing links.
CREATE TABLE "TeamNote" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "customerId" uuid REFERENCES "Customer"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  "propertyId" uuid REFERENCES "Property"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  "leadId" uuid REFERENCES "Lead"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  "jobId" uuid REFERENCES "Job"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  "visitId" uuid REFERENCES "Visit"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  visibility text NOT NULL CHECK (visibility IN ('Owner Only','Office Only','Operational Team')),
  category text NOT NULL CHECK (category IN ('General','Phone Call','Customer Preference','Property',
    'Access Instructions','Dispatcher','Technician','Job','Follow-up','Important','Financial','Management Only')),
  CHECK (num_nonnulls("customerId","propertyId","leadId","jobId","visitId")=1),
  CHECK (category NOT IN ('Financial','Management Only') OR visibility='Owner Only')
);
CREATE INDEX "TeamNote_customerId_idx" ON "TeamNote" ("customerId");
CREATE INDEX "TeamNote_propertyId_idx" ON "TeamNote" ("propertyId");
CREATE INDEX "TeamNote_leadId_idx" ON "TeamNote" ("leadId");
CREATE INDEX "TeamNote_jobId_idx" ON "TeamNote" ("jobId");
CREATE INDEX "TeamNote_visitId_idx" ON "TeamNote" ("visitId");

-- Insert-only application grants. Pin and archive events never copy old text.
CREATE TABLE "TeamNoteRevision" (
  "noteId" uuid NOT NULL REFERENCES "TeamNote"(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  actor text NOT NULL,
  author text NOT NULL,
  role text NOT NULL,
  action text NOT NULL CHECK (action IN ('add','edit','pin','unpin','archive')),
  at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  body varchar(2000),
  pinned boolean NOT NULL,
  "requestKey" uuid NOT NULL,
  digest text NOT NULL,
  correlation uuid NOT NULL,
  PRIMARY KEY ("noteId", version),
  UNIQUE (actor, "requestKey"),
  CHECK ((version=1)=(action='add')),
  CHECK ((body IS NOT NULL)=(action IN ('add','edit')) AND btrim(body)<>''),
  CHECK (action<>'pin' OR pinned),
  CHECK (action NOT IN ('unpin','archive') OR NOT pinned)
);
COMMIT;
