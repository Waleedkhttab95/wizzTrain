-- The landing page's request-access form. Purely additive: one new enum and
-- one new table, referenced by nothing and referencing nothing, so there is
-- no existing row to migrate and no backfill to get wrong.
CREATE TYPE "TraineeBand" AS ENUM ('UP_TO_5', 'FROM_6_TO_15', 'FROM_16_TO_30', 'OVER_30');

CREATE TABLE "access_requests" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "traineeBand" "TraineeBand" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_requests_pkey" PRIMARY KEY ("id")
);

-- Newest first is the only read this table has.
CREATE INDEX "access_requests_createdAt_idx" ON "access_requests"("createdAt");
