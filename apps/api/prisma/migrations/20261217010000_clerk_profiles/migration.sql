CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'DISABLED', 'DELETED');

ALTER TABLE "User"
  ALTER COLUMN "username" DROP NOT NULL,
  ADD COLUMN "clerkUserId" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "fullName" TEXT,
  ADD COLUMN "avatarUrl" TEXT,
  ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN "clerkUpdatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_clerkUserId_key" ON "User"("clerkUserId");
