CREATE TABLE "BannerBatch" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "cleanup" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "BannerBatch_ownerId_clientId_key" ON "BannerBatch"("ownerId", "clientId");
CREATE INDEX "BannerBatch_status_createdAt_idx" ON "BannerBatch"("status", "createdAt");
CREATE INDEX "BannerBatch_ownerId_createdAt_idx" ON "BannerBatch"("ownerId", "createdAt");
