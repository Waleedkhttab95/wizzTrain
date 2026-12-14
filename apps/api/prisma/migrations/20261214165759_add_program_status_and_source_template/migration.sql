-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- DropIndex
DROP INDEX "workout_programs_clientId_isActive_idx";

-- AlterTable
ALTER TABLE "workout_programs" ADD COLUMN     "sourceTemplateId" TEXT,
ADD COLUMN     "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT';

-- Backfill: every program that already exists was visible to its client
-- before this migration, and the new column defaults to DRAFT. Without this
-- line each live client opens the app to "no programme yet".
UPDATE "workout_programs" SET "status" = 'PUBLISHED';

-- CreateIndex
CREATE INDEX "workout_programs_clientId_isActive_status_idx" ON "workout_programs"("clientId", "isActive", "status");

-- CreateIndex
CREATE INDEX "workout_programs_sourceTemplateId_idx" ON "workout_programs"("sourceTemplateId");

-- AddForeignKey
ALTER TABLE "workout_programs" ADD CONSTRAINT "workout_programs_sourceTemplateId_fkey" FOREIGN KEY ("sourceTemplateId") REFERENCES "program_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
