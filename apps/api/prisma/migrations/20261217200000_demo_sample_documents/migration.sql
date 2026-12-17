ALTER TABLE "Document" ADD COLUMN "isSample" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Document"
SET "isSample" = true
WHERE "uploadedById" = (SELECT "id" FROM "User" WHERE "email" = 'demo@knowledgehub.ai')
  AND "originalFileName" IN ('employee-handbook.md', 'product-roadmap.md', 'incident-response.md');

UPDATE "Membership"
SET "role" = 'MEMBER', "updatedAt" = NOW()
WHERE "userId" = (SELECT "id" FROM "User" WHERE "email" = 'demo@knowledgehub.ai');
