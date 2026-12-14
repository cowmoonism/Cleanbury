BEGIN;
-- CreateTable
CREATE TABLE "Technician" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "userId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "skills" TEXT NOT NULL,
    "regions" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Technician_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "technicianId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "weekday" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "removed" TIMESTAMPTZ(3),

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "jobId" UUID NOT NULL,
    "start" TIMESTAMPTZ(3) NOT NULL,
    "end" TIMESTAMPTZ(3) NOT NULL,
    "before" INTEGER NOT NULL,
    "after" INTEGER NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "instructions" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "arrived" TIMESTAMPTZ(3),
    "finished" TIMESTAMPTZ(3),
    "cancelled" TIMESTAMPTZ(3),
    "cancelledBy" TEXT,
    "reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "technicianId" UUID NOT NULL,
    "visitId" UUID NOT NULL,
    "assigned" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "released" TIMESTAMPTZ(3),

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Technician_userId_key" ON "Technician"("userId");

-- CreateIndex
CREATE INDEX "Shift_technicianId_day_idx" ON "Shift"("technicianId", "day");

-- CreateIndex
CREATE INDEX "Visit_start_stage_idx" ON "Visit"("start", "stage");

-- CreateIndex
CREATE INDEX "Visit_jobId_stage_idx" ON "Visit"("jobId", "stage");

-- CreateIndex
CREATE INDEX "Assignment_technicianId_released_idx" ON "Assignment"("technicianId", "released");

-- CreateIndex
CREATE INDEX "Assignment_visitId_released_idx" ON "Assignment"("visitId", "released");

-- AddForeignKey
ALTER TABLE "Technician" ADD CONSTRAINT "Technician_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "Technician"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "Technician"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Technician" ADD CONSTRAINT tech_name CHECK(length(btrim(name)) BETWEEN 1 AND 80 AND version>0);
ALTER TABLE "Shift" ADD CONSTRAINT shift_window CHECK (
  weekday BETWEEN 0 AND 6 AND kind IN ('WEEKLY','OFF','BLOCK','EXTRA') AND
  0<="start" AND "start"<"end" AND "end"<=1440);
CREATE UNIQUE INDEX weekly_rule ON "Shift" ("technicianId",day,weekday)
 WHERE removed IS NULL AND kind IN ('WEEKLY','OFF');
CREATE UNIQUE INDEX daily_override ON "Shift" ("technicianId",day)
 WHERE removed IS NULL AND kind='EXTRA';
ALTER TABLE "Visit" ADD CONSTRAINT visit_window CHECK (
 "start"<"end" AND "end"-"start"<=interval '1 day' AND
 "before" BETWEEN 0 AND 240 AND "after" BETWEEN 0 AND 240 AND version>0 AND
 stage IN ('SCHEDULED','CONFIRMED','EN_ROUTE','ARRIVED','IN_PROGRESS','COMPLETED','CANCELLED','NO_SHOW') AND
 (stage<>'CANCELLED' OR (cancelled IS NOT NULL AND "cancelledBy" IS NOT NULL AND length(btrim(reason))>0)) AND
 (stage<>'COMPLETED' OR finished IS NOT NULL));
CREATE UNIQUE INDEX current_assignment ON "Assignment" ("visitId","technicianId") WHERE released IS NULL;
ALTER TABLE "Activity" DROP CONSTRAINT activity_shape, ADD CONSTRAINT activity_shape CHECK (
 (entity IN ('leads','customers','properties','jobs','catalog','dashboard') AND
 action IN ('created','edited','converted','archived','note','assignment','snapshot','denied',
 'CONTACTED','QUALIFIED','LOST','IN_PROGRESS','COMPLETED','CANCELLED')) OR
 (entity='technicians' AND action IN ('created','edited','availability')) OR
 (entity='jobs' AND action IN ('visit_created','visit_moved','crew_changed','visit_status')));
COMMIT;
