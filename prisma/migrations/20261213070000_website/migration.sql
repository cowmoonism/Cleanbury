-- CreateTable
CREATE TABLE "PublishedSite" (
    "id" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,

    CONSTRAINT "PublishedSite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteRevision" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "item" VARCHAR(100) NOT NULL,
    "version" INTEGER NOT NULL,
    "base" INTEGER NOT NULL,
    "state" VARCHAR(16) NOT NULL,
    "actor" TEXT NOT NULL,
    "summary" VARCHAR(180) NOT NULL,
    "fields" JSONB NOT NULL,
    "restoredFrom" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteAudit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor" TEXT NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "item" VARCHAR(100) NOT NULL,
    "revision" UUID,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteMedia" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "filename" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "size" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "actor" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublishedImage" (
    "id" UUID NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "PublishedImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteRevision_createdAt_idx" ON "SiteRevision"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SiteRevision_item_version_key" ON "SiteRevision"("item", "version");

-- CreateIndex
CREATE INDEX "SiteAudit_createdAt_idx" ON "SiteAudit"("createdAt");
ALTER TABLE "PublishedSite" ADD CHECK (id=1 AND version>0 AND jsonb_typeof(content)='object');
ALTER TABLE "SiteRevision" ADD CHECK (version>0 AND base>0 AND state IN ('Published','Draft','Review','Approved','Rejected','Restored') AND jsonb_typeof(fields)='object');
ALTER TABLE "SiteMedia" ADD CHECK (size=octet_length(bytes) AND size BETWEEN 1 AND 4194304 AND width BETWEEN 1 AND 4096 AND height BETWEEN 1 AND 4096 AND NOT (archived AND approved));
