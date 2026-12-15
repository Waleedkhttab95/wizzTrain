-- CreateEnum
CREATE TYPE "MuscleGroup" AS ENUM ('CHEST', 'BACK', 'SHOULDERS', 'ARMS', 'LEGS', 'GLUTES', 'CORE', 'CARDIO', 'FULL_BODY', 'OTHER');

-- AlterTable
ALTER TABLE "exercise_items" ADD COLUMN     "libraryItemId" TEXT;

-- CreateTable
CREATE TABLE "exercise_library_items" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "muscleGroup" "MuscleGroup" NOT NULL DEFAULT 'OTHER',
    "equipment" TEXT,
    "videoUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_library_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exercise_library_items_trainerId_muscleGroup_idx" ON "exercise_library_items"("trainerId", "muscleGroup");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_library_items_trainerId_nameKey_key" ON "exercise_library_items"("trainerId", "nameKey");

-- CreateIndex
CREATE INDEX "exercise_items_libraryItemId_idx" ON "exercise_items"("libraryItemId");

-- AddForeignKey
ALTER TABLE "exercise_items" ADD CONSTRAINT "exercise_items_libraryItemId_fkey" FOREIGN KEY ("libraryItemId") REFERENCES "exercise_library_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_library_items" ADD CONSTRAINT "exercise_library_items_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "trainers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────────────────
-- Backfill: seed each trainer's library from the exercise names they already
-- use, so the autocomplete is useful from the first keystroke rather than
-- after the tenth. Additive only — nothing existing is rewritten.
--
-- `pg_temp.exercise_name_key` mirrors `exerciseNameKey()` in
-- packages/shared/src/exercise-name.ts. The two must change together, or a
-- name seeded here will not match the key the API computes later and the
-- trainer ends up with a duplicate entry. It is created in `pg_temp` so it
-- disappears with the session and leaves no function behind in the schema.
-- ─────────────────────────────────────────────────────────────────────────

CREATE FUNCTION pg_temp.exercise_name_key(name TEXT) RETURNS TEXT AS $$
  SELECT btrim(
    regexp_replace(
      translate(
        -- Arabic diacritics (U+064B–U+0652) and tatweel (U+0640) carry no
        -- meaning for matching.
        regexp_replace(lower(name), '[ًٌٍَُِّْـ]', '', 'g'),
        -- أ إ آ ٱ → ا, ى → ي, ة → ه
        'أإآٱىة', 'اااايه'
      ),
      '\s+', ' ', 'g'
    )
  );
$$ LANGUAGE SQL IMMUTABLE;

WITH used AS (
  SELECT cl."trainerId" AS trainer_id, ei."name" AS name, ei."videoUrl" AS video_url
  FROM "exercise_items" ei
  JOIN "workout_days" wd ON wd."id" = ei."workoutDayId"
  JOIN "workout_programs" wp ON wp."id" = wd."programId"
  JOIN "clients" cl ON cl."id" = wp."clientId"
  UNION ALL
  SELECT pt."trainerId", te."name", te."videoUrl"
  FROM "template_exercises" te
  JOIN "template_days" td ON td."id" = te."templateDayId"
  JOIN "program_templates" pt ON pt."id" = td."templateId"
),
keyed AS (
  SELECT trainer_id, name, video_url, pg_temp.exercise_name_key(name) AS name_key
  FROM used
  WHERE pg_temp.exercise_name_key(name) <> ''
),
-- One row per (trainer, key). Prefer a spelling that came with a video link,
-- so the seeded entry carries the demonstration the trainer already found.
picked AS (
  SELECT DISTINCT ON (trainer_id, name_key) trainer_id, name_key, name, video_url
  FROM keyed
  ORDER BY trainer_id, name_key, (video_url IS NULL), name
)
INSERT INTO "exercise_library_items" ("id", "trainerId", "name", "nameKey", "muscleGroup", "videoUrl", "createdAt", "updatedAt")
SELECT gen_random_uuid()::TEXT, trainer_id, name, name_key, 'OTHER', video_url, NOW(), NOW()
FROM picked
ON CONFLICT ("trainerId", "nameKey") DO NOTHING;

-- Point the existing exercises at the entries just seeded, so usage counts
-- start out honest.
UPDATE "exercise_items" ei
SET "libraryItemId" = li."id"
FROM "workout_days" wd, "workout_programs" wp, "clients" cl, "exercise_library_items" li
WHERE wd."id" = ei."workoutDayId"
  AND wp."id" = wd."programId"
  AND cl."id" = wp."clientId"
  AND li."trainerId" = cl."trainerId"
  AND li."nameKey" = pg_temp.exercise_name_key(ei."name")
  AND ei."libraryItemId" IS NULL;
