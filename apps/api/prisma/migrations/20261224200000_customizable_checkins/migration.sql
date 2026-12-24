-- Customizable check-ins: a cadence per assignment, forms that can belong to
-- one trainee, units on numeric questions, and a per-trainee choice of which
-- built-in daily fields are asked for.

CREATE TYPE "CheckInCadence" AS ENUM ('DAILY', 'WEEKLY', 'EVERY_N_DAYS', 'MONTHLY');

-- Cadence. Every existing assignment is weekly and keeps its due day, so the
-- default plus the nullable columns leave live data meaning exactly what it
-- meant before this ran.
ALTER TABLE "checkin_assignments"
  ADD COLUMN "cadence" "CheckInCadence" NOT NULL DEFAULT 'WEEKLY',
  ADD COLUMN "intervalDays" INTEGER,
  ADD COLUMN "anchorDate" DATE,
  ADD COLUMN "dueDayOfMonth" INTEGER;

-- dueDayOfWeek stops being universal: it belongs to WEEKLY alone now.
ALTER TABLE "checkin_assignments" ALTER COLUMN "dueDayOfWeek" DROP NOT NULL;

-- A form may belong to one trainee instead of to the trainer's library.
ALTER TABLE "checkin_forms" ADD COLUMN "clientId" TEXT;
ALTER TABLE "checkin_forms"
  ADD CONSTRAINT "checkin_forms_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "checkin_forms_clientId_idx" ON "checkin_forms"("clientId");

-- What a NUMBER question is measured in.
ALTER TABLE "checkin_questions" ADD COLUMN "unit" TEXT;

-- Which built-in daily questions each trainee is asked. Existing trainees are
-- backfilled with all ten, so nobody's daily log changes the day this ships.
ALTER TABLE "clients" ADD COLUMN "dailyFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
UPDATE "clients" SET "dailyFields" = ARRAY[
  'weight', 'kcal', 'protein', 'carb', 'fat', 'fiber', 'water', 'sleep', 'steps', 'note'
];
