-- AlterTable
ALTER TABLE "PlanDay" ADD COLUMN     "weekId" TEXT;

-- AlterTable
ALTER TABLE "WorkoutPlan" ADD COLUMN     "weeklyProgressionEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weeklyProgressionWeeks" INTEGER;

-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN     "weekNumber" INTEGER;

-- CreateTable
CREATE TABLE "PlanWeek" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanWeek_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlanWeek_versionId_idx" ON "PlanWeek"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "PlanWeek_versionId_weekNumber_key" ON "PlanWeek"("versionId", "weekNumber");

-- CreateIndex
CREATE INDEX "PlanDay_weekId_idx" ON "PlanDay"("weekId");

-- AddForeignKey
ALTER TABLE "PlanWeek" ADD CONSTRAINT "PlanWeek_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "PlanVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanDay" ADD CONSTRAINT "PlanDay_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "PlanWeek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

