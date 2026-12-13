BEGIN;

-- CreateEnum
CREATE TYPE "OfferKind" AS ENUM ('SERVICE', 'PACKAGE');

-- CreateEnum
CREATE TYPE "PriceKind" AS ENUM ('FIXED', 'STARTING', 'PLUS_PARTS', 'PARTS_LABOR', 'QUOTE', 'CONDITION_QUOTE');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "DeliveryState" AS ENUM ('PENDING', 'LEASED', 'RETRY_DUE', 'DELIVERED', 'FAILED');

-- CreateTable
CREATE TABLE "Category" (
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "Service" (
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "categoryCode" VARCHAR(40) NOT NULL,
    "kind" "OfferKind" NOT NULL DEFAULT 'SERVICE',
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Service_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "PackageComponent" (
    "packageCode" VARCHAR(64) NOT NULL,
    "packageKind" "OfferKind" NOT NULL DEFAULT 'PACKAGE',
    "componentCode" VARCHAR(64) NOT NULL,
    "componentKind" "OfferKind" NOT NULL DEFAULT 'SERVICE',

    CONSTRAINT "PackageComponent_pkey" PRIMARY KEY ("packageCode","componentCode")
);

-- CreateTable
CREATE TABLE "ServicePrice" (
    "serviceCode" VARCHAR(64) NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(3) NOT NULL,
    "kind" "PriceKind" NOT NULL,
    "cents" INTEGER,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',

    CONSTRAINT "ServicePrice_pkey" PRIMARY KEY ("serviceCode","effectiveFrom")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firstName" VARCHAR(80) NOT NULL,
    "lastName" VARCHAR(80),
    "email" VARCHAR(254),
    "phone" VARCHAR(16),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customerId" UUID NOT NULL,
    "street" VARCHAR(160) NOT NULL,
    "unit" VARCHAR(50),
    "city" VARCHAR(80) NOT NULL,
    "state" VARCHAR(2) NOT NULL,
    "zip" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reference" VARCHAR(24) NOT NULL,
    "requestKey" UUID NOT NULL,
    "digest" CHAR(64) NOT NULL,
    "firstName" VARCHAR(80) NOT NULL,
    "lastName" VARCHAR(80),
    "phone" VARCHAR(16),
    "email" VARCHAR(254),
    "street" VARCHAR(160),
    "unit" VARCHAR(50),
    "city" VARCHAR(80),
    "state" VARCHAR(2),
    "zip" VARCHAR(10),
    "requestedCode" VARCHAR(64) NOT NULL,
    "preferredDate" DATE,
    "preferredStart" INTEGER,
    "preferredEnd" INTEGER,
    "comments" VARCHAR(2000),
    "source" VARCHAR(32) NOT NULL,
    "utmSource" VARCHAR(100),
    "utmMedium" VARCHAR(100),
    "utmCampaign" VARCHAR(100),
    "utmTerm" VARCHAR(100),
    "utmContent" VARCHAR(100),
    "consentVersion" VARCHAR(64),
    "consentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "customerId" UUID,
    "propertyId" UUID,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboxEvent" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "leadId" UUID NOT NULL,
    "type" VARCHAR(48) NOT NULL DEFAULT 'lead.created',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "state" "DeliveryState" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseToken" UUID,
    "leaseUntil" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "failureCode" VARCHAR(40),

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "leadId" UUID NOT NULL,
    "action" VARCHAR(48) NOT NULL DEFAULT 'lead.accepted',
    "correlationId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Service_categoryCode_idx" ON "Service"("categoryCode");

-- CreateIndex
CREATE UNIQUE INDEX "Service_code_kind_key" ON "Service"("code", "kind");

-- CreateIndex
CREATE INDEX "PackageComponent_componentCode_idx" ON "PackageComponent"("componentCode");

-- CreateIndex
CREATE UNIQUE INDEX "Property_customerId_id_key" ON "Property"("customerId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_reference_key" ON "Lead"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_requestKey_key" ON "Lead"("requestKey");

-- CreateIndex
CREATE INDEX "Lead_customerId_propertyId_idx" ON "Lead"("customerId", "propertyId");

-- CreateIndex
CREATE INDEX "Lead_requestedCode_idx" ON "Lead"("requestedCode");

-- CreateIndex
CREATE INDEX "Lead_status_createdAt_id_idx" ON "Lead"("status", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "OutboxEvent_leadId_type_key" ON "OutboxEvent"("leadId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "AuditEvent_leadId_action_key" ON "AuditEvent"("leadId", "action");

-- AddForeignKey
ALTER TABLE "Service" ADD CONSTRAINT "Service_categoryCode_fkey" FOREIGN KEY ("categoryCode") REFERENCES "Category"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_packageCode_packageKind_fkey" FOREIGN KEY ("packageCode", "packageKind") REFERENCES "Service"("code", "kind") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_componentCode_componentKind_fkey" FOREIGN KEY ("componentCode", "componentKind") REFERENCES "Service"("code", "kind") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ServicePrice" ADD CONSTRAINT "ServicePrice_serviceCode_fkey" FOREIGN KEY ("serviceCode") REFERENCES "Service"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_requestedCode_fkey" FOREIGN KEY ("requestedCode") REFERENCES "Service"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_customerId_propertyId_fkey" FOREIGN KEY ("customerId", "propertyId") REFERENCES "Property"("customerId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "OutboxEvent" ADD CONSTRAINT "OutboxEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "PackageComponent" ADD CONSTRAINT valid_members
  CHECK ("packageKind" = 'PACKAGE' AND "componentKind" = 'SERVICE' AND "packageCode" <> "componentCode");
ALTER TABLE "ServicePrice" ADD CONSTRAINT valid_money CHECK (
  currency = 'USD' AND CASE WHEN kind IN ('QUOTE','CONDITION_QUOTE','PARTS_LABOR')
    THEN cents IS NULL ELSE cents IS NOT NULL AND cents > 0 END);

ALTER TABLE "Customer" ADD CONSTRAINT customer_contact CHECK (
  btrim("firstName") <> '' AND (email IS NOT NULL OR phone IS NOT NULL)
  AND email IS DISTINCT FROM '' AND phone IS DISTINCT FROM ''
  AND (phone IS NULL OR phone ~ '^\+1[0-9]{10}$'));
ALTER TABLE "Property" ADD CONSTRAINT us_address CHECK (
  btrim(street) <> '' AND btrim(city) <> '' AND state ~ '^[A-Z]{2}$'
  AND zip ~ '^[0-9]{5}(-[0-9]{4})?$');

ALTER TABLE "Lead"
  ADD CONSTRAINT lead_contact CHECK (btrim("firstName") <> '' AND (email IS NOT NULL OR phone IS NOT NULL)
    AND (phone IS NULL OR phone ~ '^\+1[0-9]{10}$')
    AND (email IS NULL OR email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
  ADD CONSTRAINT lead_identity CHECK (reference ~ '^CB-[0-9A-F]{16}$' AND digest ~ '^[0-9a-f]{64}$'
    AND source IN ('website','demo','test')),
  ADD CONSTRAINT lead_location CHECK ((state IS NULL OR state ~ '^[A-Z]{2}$') AND
    (zip IS NULL OR zip ~ '^[0-9]{5}(-[0-9]{4})?$')),
  ADD CONSTRAINT lead_preferences CHECK (
    ("preferredStart" IS NULL AND "preferredEnd" IS NULL) OR
    ("preferredDate" IS NOT NULL AND "preferredStart" IS NOT NULL AND "preferredEnd" IS NOT NULL
     AND "preferredStart" >= 0 AND "preferredEnd" <= 1440 AND "preferredStart" < "preferredEnd")),
  ADD CONSTRAINT consent_pair CHECK (("consentAt" IS NULL) = ("consentVersion" IS NULL)),
  ADD CONSTRAINT known_customer CHECK ("customerId" IS NOT NULL OR ("propertyId" IS NULL AND status <> 'CONVERTED'));

ALTER TABLE "OutboxEvent"
  ADD CONSTRAINT known_event CHECK (type = 'lead.created' AND version = 1 AND attempts >= 0),
  ADD CONSTRAINT lease_pair CHECK (("leaseUntil" IS NOT NULL) = (state = 'LEASED')
    AND ("leaseToken" IS NOT NULL) = (state = 'LEASED')),
  ADD CONSTRAINT completion CHECK (("completedAt" IS NOT NULL) = (state IN ('FAILED','DELIVERED'))),
  ADD CONSTRAINT safe_failure CHECK (("failureCode" IS NOT NULL) = (state IN ('FAILED','RETRY_DUE'))
    AND ("failureCode" IS NULL OR "failureCode" IN ('TIMEOUT','RATE_LIMIT','UNAVAILABLE','DENIED','AMBIGUOUS')));
ALTER TABLE "AuditEvent" ADD CONSTRAINT known_action CHECK (action = 'lead.accepted');

-- Require complete acceptance even if another insert path is added later.
CREATE FUNCTION public.require_acceptance() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."OutboxEvent" WHERE "leadId" = NEW.id)
    OR NOT EXISTS (SELECT 1 FROM public."AuditEvent" WHERE "leadId" = NEW.id) THEN
    RAISE EXCEPTION 'Incomplete acceptance' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER complete_acceptance AFTER INSERT ON "Lead"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.require_acceptance();

CREATE FUNCTION public.protect_submission() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF (to_jsonb(NEW) - ARRAY['status','updatedAt','customerId','propertyId']) IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['status','updatedAt','customerId','propertyId']) THEN
    RAISE EXCEPTION 'Immutable submission' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_submission BEFORE UPDATE ON "Lead"
  FOR EACH ROW EXECUTE FUNCTION public.protect_submission();

CREATE FUNCTION public.keep_revision() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Append a revision instead' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER price_history BEFORE UPDATE OR DELETE ON "ServicePrice"
  FOR EACH ROW EXECUTE FUNCTION public.keep_revision();
COMMIT;
