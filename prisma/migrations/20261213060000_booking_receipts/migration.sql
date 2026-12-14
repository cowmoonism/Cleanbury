CREATE TABLE "BookingReceipt" (
  "actor" TEXT NOT NULL,
  "requestKey" UUID NOT NULL,
  "digest" CHAR(64) NOT NULL CHECK ("digest" ~ '^[0-9a-f]{64}$'),
  "visitId" UUID NOT NULL REFERENCES "Visit"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingReceipt_pkey" PRIMARY KEY ("actor","requestKey")
);
CREATE UNIQUE INDEX "BookingReceipt_visitId_key" ON "BookingReceipt"("visitId");
