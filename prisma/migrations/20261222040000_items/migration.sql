CREATE TABLE "InvoiceItemRevision" (
  id UUID NOT NULL,
  version INTEGER NOT NULL CHECK(version>0),
  operation UUID NOT NULL UNIQUE,
  actor TEXT NOT NULL REFERENCES "User"(id) ON DELETE RESTRICT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "serviceCode" TEXT REFERENCES "Service"(code) ON DELETE RESTRICT,
  archived BOOLEAN NOT NULL,
  item JSONB NOT NULL CHECK(jsonb_typeof(item)='object'),
  PRIMARY KEY(id,version),
  CHECK ("serviceCode" IS NULL OR "serviceCode" NOT IN ('sanitize','other'))
);
