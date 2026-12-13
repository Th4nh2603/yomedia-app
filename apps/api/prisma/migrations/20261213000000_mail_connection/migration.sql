CREATE TABLE "MailConnection" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "homeAccountId" TEXT NOT NULL,
  "accountLabel" TEXT NOT NULL,
  "tokenCache" BYTEA NOT NULL,
  "keyVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MailConnection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MailConnection_userId_key" ON "MailConnection"("userId");

CREATE TABLE "MailOAuthTransaction" (
  "id" TEXT NOT NULL,
  "stateHash" TEXT NOT NULL,
  "bindingHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "verifier" BYTEA NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "pendingTokenCache" BYTEA,
  "pendingTenantId" TEXT,
  "pendingAccountId" TEXT,
  "pendingAccountLabel" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MailOAuthTransaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MailOAuthTransaction_stateHash_key" ON "MailOAuthTransaction"("stateHash");
CREATE INDEX "MailOAuthTransaction_userId_expiresAt_idx" ON "MailOAuthTransaction"("userId", "expiresAt");

CREATE TABLE "MailSendRequest" (
  "id" TEXT NOT NULL,
  "connectionId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MailSendRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MailSendRequest_connectionId_key_key" ON "MailSendRequest"("connectionId", "key");
ALTER TABLE "MailSendRequest" ADD CONSTRAINT "MailSendRequest_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "MailConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
