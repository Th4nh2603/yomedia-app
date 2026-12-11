CREATE TYPE "AppRole" AS ENUM ('ADMIN');
CREATE TABLE "UserRole" (
  "userId" TEXT PRIMARY KEY,
  "role" "AppRole" NOT NULL
);
CREATE INDEX "UploadActivity_createdAt_id_idx" ON "UploadActivity" ("createdAt", "id");
