-- Reassign any existing notifications of the types being removed before
-- the enum swap below, so this migration doesn't fail against a production
-- database that has live MEDIA_RECEIVED/LINK_RECEIVED rows.
UPDATE "Notification" SET "type" = 'GENERAL_MESSAGE' WHERE "type" IN ('MEDIA_RECEIVED', 'LINK_RECEIVED');

-- AlterEnum
BEGIN;
CREATE TYPE "NotificationType_new" AS ENUM ('PLAN_ASSIGNED', 'PLAN_UPDATED', 'EXERCISE_UPDATED', 'GENERAL_MESSAGE', 'WORKOUT_COMPLETED', 'LOAD_UPDATED', 'NEW_PERSONAL_RECORD', 'NEW_MEASUREMENT', 'STUDENT_LINKED', 'WEEKLY_CHECKIN', 'SUPPORT_TICKET_REPLY', 'SUPPORT_TICKET_NEW', 'SUPPORT_TICKET_STATUS');
ALTER TABLE "Notification" ALTER COLUMN "type" TYPE "NotificationType_new" USING ("type"::text::"NotificationType_new");
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
DROP TYPE "public"."NotificationType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Link" DROP CONSTRAINT "Link_recipientId_fkey";

-- DropForeignKey
ALTER TABLE "Link" DROP CONSTRAINT "Link_relatedPlanExerciseId_fkey";

-- DropForeignKey
ALTER TABLE "Link" DROP CONSTRAINT "Link_relatedPlanId_fkey";

-- DropForeignKey
ALTER TABLE "Link" DROP CONSTRAINT "Link_senderId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_recipientId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_relatedExerciseLogId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_relatedMeasurementId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_relatedPlanExerciseId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_relatedPlanId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_relatedSessionId_fkey";

-- DropForeignKey
ALTER TABLE "Media" DROP CONSTRAINT "Media_uploaderId_fkey";

-- AlterTable
ALTER TABLE "FatigueRecoveryEntry" DROP COLUMN "doms";

-- AlterTable
ALTER TABLE "PlanExercise" DROP COLUMN "executionTimeSeconds",
DROP COLUMN "externalLink",
DROP COLUMN "imageUrl",
DROP COLUMN "loadKg",
DROP COLUMN "percent1RM",
DROP COLUMN "repRangeMax",
DROP COLUMN "repRangeMin",
DROP COLUMN "rpe",
DROP COLUMN "timeUnderTensionSeconds",
ADD COLUMN     "tutSeconds" INTEGER;

-- DropTable
DROP TABLE "Link";

-- DropTable
DROP TABLE "Media";

-- DropEnum
DROP TYPE "MediaContext";

-- DropEnum
DROP TYPE "MediaType";

-- CreateTable
CREATE TABLE "WeeklyCheckIn" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "weekOf" TIMESTAMP(3) NOT NULL,
    "energy" INTEGER,
    "sleepQuality" INTEGER,
    "pain" INTEGER,
    "recovery" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeeklyCheckIn_studentId_idx" ON "WeeklyCheckIn"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyCheckIn_studentId_weekOf_key" ON "WeeklyCheckIn"("studentId", "weekOf");

-- AddForeignKey
ALTER TABLE "WeeklyCheckIn" ADD CONSTRAINT "WeeklyCheckIn_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
