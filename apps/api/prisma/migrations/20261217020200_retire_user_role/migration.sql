BEGIN;
LOCK TABLE "UserRole", "User" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "UserRole" r
    FULL JOIN (SELECT "clerkUserId", "role" FROM "User" WHERE "role" = 'ADMIN') u
      ON u."clerkUserId" = r."userId"
    WHERE r."role" IS DISTINCT FROM u."role"
  ) THEN
    RAISE EXCEPTION 'Admin assignments differ. Reconcile before retiring UserRole.';
  END IF;
END $$;
DROP TABLE "UserRole";
COMMIT;
