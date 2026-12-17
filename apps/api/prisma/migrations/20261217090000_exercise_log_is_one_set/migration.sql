-- An exercise log becomes one SET rather than one exercise.
--
-- The old shape put every set in a free-form string: "10/9/9". This splits
-- those apart into real rows instead of dropping the column and losing them.
-- Separators seen in the wild: "/", "-", "," and the Arabic comma "،".

-- 1. Which set a row is. Every existing row starts as set 1; the explode
--    below renumbers the ones that turn out to carry more than one.
ALTER TABLE "exercise_logs" ADD COLUMN "setNumber" INTEGER NOT NULL DEFAULT 1;

-- 2. Every set after the first becomes its own row, carrying the same weight
--    and timestamp as the row it came from.
INSERT INTO "exercise_logs" (
  "id", "exerciseItemId", "completedAt", "actualWeightKg", "actualReps", "setNumber"
)
SELECT
  gen_random_uuid(),
  split."exerciseItemId",
  split."completedAt",
  split."actualWeightKg",
  split.token,
  split.ord
FROM (
  SELECT
    l."exerciseItemId",
    l."completedAt",
    l."actualWeightKg",
    t.token,
    t.ord
  FROM "exercise_logs" l
  CROSS JOIN LATERAL unnest(
    regexp_split_to_array(btrim(l."actualReps"), '\s*[/,،-]\s*')
  ) WITH ORDINALITY AS t(token, ord)
  WHERE l."actualReps" IS NOT NULL AND btrim(l."actualReps") <> ''
) AS split
WHERE split.ord > 1;

-- 3. The row that was already there keeps only its own first set.
UPDATE "exercise_logs"
SET "actualReps" = (regexp_split_to_array(btrim("actualReps"), '\s*[/,،-]\s*'))[1]
WHERE "actualReps" IS NOT NULL AND btrim("actualReps") <> '';

-- 4. Reps become a number.
--
--    Digits are kept and everything else dropped, so "20 دقيقة" survives as
--    20 — the unit lives on in the trainer's planned reps, which stays free
--    text. A token with no digits at all ("AMRAP", "-") becomes NULL rather
--    than failing the migration: the set still happened, the count is just
--    not a number anyone recorded.
ALTER TABLE "exercise_logs"
  ALTER COLUMN "actualReps" TYPE INTEGER
  USING NULLIF(regexp_replace(COALESCE("actualReps", ''), '[^0-9]', '', 'g'), '')::INTEGER;

-- 5. Reading a day's sets in order is the common query.
CREATE INDEX "exercise_logs_exerciseItemId_setNumber_idx"
  ON "exercise_logs"("exerciseItemId", "setNumber");
