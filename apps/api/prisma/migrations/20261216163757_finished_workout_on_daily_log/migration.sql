-- AlterTable
ALTER TABLE "daily_logs" ADD COLUMN     "workoutDayId" TEXT,
ADD COLUMN     "workoutFinishedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "daily_logs_workoutDayId_idx" ON "daily_logs"("workoutDayId");

-- AddForeignKey
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_workoutDayId_fkey" FOREIGN KEY ("workoutDayId") REFERENCES "workout_days"("id") ON DELETE SET NULL ON UPDATE CASCADE;
