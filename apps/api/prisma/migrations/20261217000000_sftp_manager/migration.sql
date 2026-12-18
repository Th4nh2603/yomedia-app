-- CreateEnum
CREATE TYPE "SftpAuthType" AS ENUM ('PASSWORD', 'PRIVATE_KEY');

-- CreateTable
CREATE TABLE "SftpConnection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 22,
    "username" TEXT NOT NULL,
    "authType" "SftpAuthType" NOT NULL,
    "encryptedSecret" BYTEA NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "hostFingerprint" TEXT NOT NULL,
    "rootDirectory" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastTestAt" TIMESTAMP(3),
    "lastTestSuccess" BOOLEAN,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SftpConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SftpActivityLog" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "path" TEXT,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SftpActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SftpConnection_name_key" ON "SftpConnection"("name");

-- CreateIndex
CREATE INDEX "SftpActivityLog_connectionId_createdAt_idx" ON "SftpActivityLog"("connectionId", "createdAt");

-- CreateIndex
CREATE INDEX "SftpActivityLog_userId_createdAt_idx" ON "SftpActivityLog"("userId", "createdAt");
