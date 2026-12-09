CREATE TABLE "UploadActivity" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "event" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UploadActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UploadActivity_ownerId_createdAt_id_idx" ON "UploadActivity"("ownerId", "createdAt", "id");
