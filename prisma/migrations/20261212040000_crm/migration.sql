BEGIN;
-- CreateEnum
CREATE TYPE "JobStage" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "access" VARCHAR(500),
ADD COLUMN     "chimney" VARCHAR(300),
ADD COLUMN     "dryer" VARCHAR(300),
ADD COLUMN     "hvac" VARCHAR(300),
ADD COLUMN     "sizeSqFt" INTEGER;

-- CreateTable
CREATE TABLE "LeadWork" (
    "leadId" UUID NOT NULL,
    "assigneeId" TEXT,
    "followUp" DATE,

    CONSTRAINT "LeadWork_pkey" PRIMARY KEY ("leadId")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reference" VARCHAR(24) NOT NULL,
    "customerId" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "leadId" UUID,
    "stage" "JobStage" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLine" (
    "jobId" UUID NOT NULL,
    "serviceCode" VARCHAR(64) NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(3) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "PriceKind" NOT NULL,
    "cents" INTEGER,
    "currency" VARCHAR(3) NOT NULL,

    CONSTRAINT "JobLine_pkey" PRIMARY KEY ("jobId","serviceCode")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor" TEXT NOT NULL,
    "entity" VARCHAR(16) NOT NULL,
    "target" UUID NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "correlationId" UUID NOT NULL,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordNote" (
    "activityId" UUID NOT NULL,
    "body" VARCHAR(2000) NOT NULL,

    CONSTRAINT "RecordNote_pkey" PRIMARY KEY ("activityId")
);

-- CreateIndex
CREATE INDEX "LeadWork_assigneeId_followUp_idx" ON "LeadWork"("assigneeId", "followUp");

-- CreateIndex
CREATE UNIQUE INDEX "Job_reference_key" ON "Job"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Job_leadId_key" ON "Job"("leadId");

-- CreateIndex
CREATE INDEX "Job_customerId_propertyId_idx" ON "Job"("customerId", "propertyId");

-- CreateIndex
CREATE INDEX "Job_stage_createdAt_idx" ON "Job"("stage", "createdAt");

-- CreateIndex
CREATE INDEX "JobLine_serviceCode_effectiveFrom_idx" ON "JobLine"("serviceCode", "effectiveFrom");

-- CreateIndex
CREATE INDEX "Activity_entity_target_createdAt_idx" ON "Activity"("entity", "target", "createdAt");

-- CreateIndex
CREATE INDEX "Activity_createdAt_idx" ON "Activity"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_correlationId_entity_target_action_key" ON "Activity"("correlationId", "entity", "target", "action");

-- AddForeignKey
ALTER TABLE "LeadWork" ADD CONSTRAINT "LeadWork_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadWork" ADD CONSTRAINT "LeadWork_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_customerId_propertyId_fkey" FOREIGN KEY ("customerId", "propertyId") REFERENCES "Property"("customerId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "JobLine" ADD CONSTRAINT "JobLine_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobLine" ADD CONSTRAINT "JobLine_serviceCode_effectiveFrom_fkey" FOREIGN KEY ("serviceCode", "effectiveFrom") REFERENCES "ServicePrice"("serviceCode", "effectiveFrom") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "RecordNote" ADD CONSTRAINT "RecordNote_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Property" ADD CONSTRAINT property_size CHECK ("sizeSqFt" IS NULL OR "sizeSqFt" > 0);
ALTER TABLE "Lead" DROP CONSTRAINT lead_identity, ADD CONSTRAINT lead_identity CHECK (
 reference ~ '^CB-[0-9A-F]{16}$' AND digest ~ '^[0-9a-f]{64}$' AND source IN ('website','demo','test','manual'));
ALTER TABLE "Lead" ADD CONSTRAINT lead_relationship UNIQUE(id,"customerId","propertyId");
ALTER TABLE "Job" ADD CONSTRAINT job_origin FOREIGN KEY ("leadId","customerId","propertyId")
 REFERENCES "Lead"(id,"customerId","propertyId") ON UPDATE RESTRICT ON DELETE RESTRICT;
ALTER TABLE "Job" ADD CONSTRAINT job_reference CHECK (reference ~ '^JB-[0-9A-F]{16}$');
ALTER TABLE "Activity" ADD CONSTRAINT activity_shape CHECK (
 entity IN ('leads','customers','properties','jobs','catalog','dashboard') AND
 action IN ('created','edited','converted','archived','note','assignment','snapshot','denied',
 'CONTACTED','QUALIFIED','LOST','IN_PROGRESS','COMPLETED','CANCELLED'));
ALTER TABLE "RecordNote" ADD CONSTRAINT note_text CHECK (btrim(body)<>'');
CREATE FUNCTION public.check_line() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM public."ServicePrice" p JOIN public."Service" s ON p."serviceCode"=s.code
 WHERE p."serviceCode"=NEW."serviceCode" AND p."effectiveFrom"=NEW."effectiveFrom"
 AND p.kind=NEW.kind AND p.cents IS NOT DISTINCT FROM NEW.cents AND p.currency=NEW.currency
 AND s.name=NEW.name AND s.active) THEN RAISE EXCEPTION 'Invalid price revision' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER verified_line BEFORE INSERT ON "JobLine" FOR EACH ROW EXECUTE FUNCTION public.check_line();
CREATE TRIGGER frozen_line BEFORE UPDATE OR DELETE ON "JobLine" FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
CREATE FUNCTION public.check_items() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM public."JobLine" WHERE "jobId"=NEW.id) THEN
 RAISE EXCEPTION 'Missing job items' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER job_items AFTER INSERT ON "Job" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_items();
-- Manual staff entries are internal records. Only the staff service may use this path.
CREATE OR REPLACE FUNCTION public.require_acceptance() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.source='manual' THEN
   IF current_user <> 'cb_crm' OR NOT EXISTS (SELECT FROM public."Activity" WHERE target=NEW.id AND entity='leads' AND action='created' AND success)
   THEN RAISE EXCEPTION 'Incomplete staff operation' USING ERRCODE='23514'; END IF;
 ELSIF NOT EXISTS (SELECT FROM public."OutboxEvent" WHERE "leadId"=NEW.id)
   OR NOT EXISTS (SELECT FROM public."AuditEvent" WHERE "leadId"=NEW.id) THEN
   RAISE EXCEPTION 'Incomplete acceptance' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
COMMIT;
