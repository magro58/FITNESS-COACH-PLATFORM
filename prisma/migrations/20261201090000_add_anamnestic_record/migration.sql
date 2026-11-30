-- CreateTable
CREATE TABLE "AnamnesticRecord" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "pathologies" TEXT,
    "injuries" TEXT,
    "allergies" TEXT,
    "medications" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnamnesticRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnamnesticRecord_studentId_key" ON "AnamnesticRecord"("studentId");

-- AddForeignKey
ALTER TABLE "AnamnesticRecord" ADD CONSTRAINT "AnamnesticRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

