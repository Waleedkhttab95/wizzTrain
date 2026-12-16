-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('TEXT', 'NUMBER', 'SCALE', 'SINGLE_CHOICE', 'MULTI_CHOICE');

-- CreateTable
CREATE TABLE "checkin_forms" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checkin_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_questions" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "type" "QuestionType" NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "orderIndex" INTEGER NOT NULL,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "options" TEXT[],
    "scaleMin" INTEGER,
    "scaleMax" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checkin_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_assignments" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "dueDayOfWeek" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checkin_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_submissions" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkin_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_answers" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "textValue" TEXT,
    "numberValue" DOUBLE PRECISION,
    "choiceValues" TEXT[],

    CONSTRAINT "checkin_answers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checkin_forms_trainerId_isArchived_idx" ON "checkin_forms"("trainerId", "isArchived");

-- CreateIndex
CREATE INDEX "checkin_questions_formId_orderIndex_idx" ON "checkin_questions"("formId", "orderIndex");

-- CreateIndex
CREATE INDEX "checkin_assignments_clientId_isActive_idx" ON "checkin_assignments"("clientId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_assignments_clientId_formId_key" ON "checkin_assignments"("clientId", "formId");

-- CreateIndex
CREATE INDEX "checkin_submissions_clientId_periodStart_idx" ON "checkin_submissions"("clientId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_submissions_clientId_formId_periodStart_key" ON "checkin_submissions"("clientId", "formId", "periodStart");

-- CreateIndex
CREATE INDEX "checkin_answers_questionId_idx" ON "checkin_answers"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_answers_submissionId_questionId_key" ON "checkin_answers"("submissionId", "questionId");

-- AddForeignKey
ALTER TABLE "checkin_forms" ADD CONSTRAINT "checkin_forms_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "trainers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_questions" ADD CONSTRAINT "checkin_questions_formId_fkey" FOREIGN KEY ("formId") REFERENCES "checkin_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_assignments" ADD CONSTRAINT "checkin_assignments_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_assignments" ADD CONSTRAINT "checkin_assignments_formId_fkey" FOREIGN KEY ("formId") REFERENCES "checkin_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_submissions" ADD CONSTRAINT "checkin_submissions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_submissions" ADD CONSTRAINT "checkin_submissions_formId_fkey" FOREIGN KEY ("formId") REFERENCES "checkin_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_answers" ADD CONSTRAINT "checkin_answers_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "checkin_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_answers" ADD CONSTRAINT "checkin_answers_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "checkin_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
