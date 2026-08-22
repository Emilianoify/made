-- Split business hours and schedule exceptions into multiple ranges per day.
--
-- The existing single openTime/closeTime pair is copied into the new tables
-- BEFORE the columns are dropped, so hours the client has already configured
-- survive the migration as a first range.

-- ─── Business hours ──────────────────────────────────────

CREATE TABLE "business_hours_ranges" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "openTime" TEXT NOT NULL,
    "closeTime" TEXT NOT NULL,

    CONSTRAINT "business_hours_ranges_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "business_hours_ranges_dayOfWeek_idx" ON "business_hours_ranges"("dayOfWeek");

ALTER TABLE "business_hours_ranges"
    ADD CONSTRAINT "business_hours_ranges_dayOfWeek_fkey"
    FOREIGN KEY ("dayOfWeek") REFERENCES "business_hours"("dayOfWeek")
    ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "business_hours_ranges" ("id", "dayOfWeek", "openTime", "closeTime")
SELECT gen_random_uuid()::text, "dayOfWeek", "openTime", "closeTime"
FROM "business_hours";

ALTER TABLE "business_hours" DROP COLUMN "openTime";
ALTER TABLE "business_hours" DROP COLUMN "closeTime";

-- ─── Schedule exceptions ─────────────────────────────────

CREATE TABLE "schedule_exception_ranges" (
    "id" TEXT NOT NULL,
    "exceptionId" TEXT NOT NULL,
    "openTime" TEXT NOT NULL,
    "closeTime" TEXT NOT NULL,

    CONSTRAINT "schedule_exception_ranges_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "schedule_exception_ranges_exceptionId_idx" ON "schedule_exception_ranges"("exceptionId");

ALTER TABLE "schedule_exception_ranges"
    ADD CONSTRAINT "schedule_exception_ranges_exceptionId_fkey"
    FOREIGN KEY ("exceptionId") REFERENCES "schedule_exceptions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- Only exceptions that actually carried a window. A closed-all-day exception
-- has NULL on both columns and must not become a range.
INSERT INTO "schedule_exception_ranges" ("id", "exceptionId", "openTime", "closeTime")
SELECT gen_random_uuid()::text, "id", "openTime", "closeTime"
FROM "schedule_exceptions"
WHERE "openTime" IS NOT NULL AND "closeTime" IS NOT NULL;

ALTER TABLE "schedule_exceptions" DROP COLUMN "openTime";
ALTER TABLE "schedule_exceptions" DROP COLUMN "closeTime";
