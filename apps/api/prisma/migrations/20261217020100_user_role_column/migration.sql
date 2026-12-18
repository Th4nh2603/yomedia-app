BEGIN;
LOCK TABLE "UserRole" IN SHARE MODE;
ALTER TABLE "User" ADD COLUMN "role" "AppRole" NOT NULL DEFAULT 'USER';

UPDATE "User" u SET "role" = r."role"
FROM "UserRole" r WHERE u."clerkUserId" = r."userId";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "UserRole" r
    LEFT JOIN "User" u ON u."clerkUserId" = r."userId"
    WHERE u."role" IS DISTINCT FROM r."role"
  ) THEN
    RAISE EXCEPTION 'Unmatched Clerk role. Sync missing users before migrating.';
  END IF;
END $$;
COMMIT;
