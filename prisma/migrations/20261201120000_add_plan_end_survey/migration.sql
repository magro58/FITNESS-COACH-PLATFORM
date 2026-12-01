-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PLAN_END_SURVEY';

-- CreateTable
CREATE TABLE "PlanEndSurvey" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "fatigueLevel" INTEGER,
    "fatigueMuscleGroups" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "stressLevel" INTEGER,
    "painLevel" INTEGER,
    "painLocation" TEXT,
    "difficultyLevel" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanEndSurvey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlanEndSurvey_planId_key" ON "PlanEndSurvey"("planId");

-- CreateIndex
CREATE INDEX "PlanEndSurvey_studentId_idx" ON "PlanEndSurvey"("studentId");

-- AddForeignKey
ALTER TABLE "PlanEndSurvey" ADD CONSTRAINT "PlanEndSurvey_planId_fkey" FOREIGN KEY ("planId") REFERENCES "WorkoutPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEndSurvey" ADD CONSTRAINT "PlanEndSurvey_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

