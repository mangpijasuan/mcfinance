-- One-time activation codes: an officer hands one to a member, who then sets
-- their own portal password. Only a keyed hash of the code is stored.
CREATE TABLE "MemberActivationCode" (
  "id" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "issuedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "MemberActivationCode_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MemberActivationCode_expires_after_created" CHECK ("expiresAt" > "createdAt"),
  CONSTRAINT "MemberActivationCode_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "MemberActivationCode_issuedBy_fkey" FOREIGN KEY ("issuedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "MemberActivationCode_memberId_createdAt_idx" ON "MemberActivationCode"("memberId", "createdAt");
