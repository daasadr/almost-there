-- Značky výmazu obsahu 90 dní po konci předplatného (lib/account/retention.ts).
ALTER TABLE "User" ADD COLUMN "retentionWarnedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "retentionPurgedAt" TIMESTAMP(3);
