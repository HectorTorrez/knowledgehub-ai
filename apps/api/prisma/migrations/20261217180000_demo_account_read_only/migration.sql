UPDATE "Membership"
SET "role" = 'OWNER', "updatedAt" = NOW()
WHERE "userId" = (SELECT "id" FROM "User" WHERE "email" = 'maya.chen@northwind.example')
  AND "organizationId" IN (
    SELECT m."organizationId"
    FROM "Membership" m
    JOIN "User" u ON u."id" = m."userId"
    WHERE u."email" = 'demo@knowledgehub.ai' AND m."role" = 'OWNER'
  );

UPDATE "Membership"
SET "role" = 'VIEWER', "updatedAt" = NOW()
WHERE "userId" = (SELECT "id" FROM "User" WHERE "email" = 'demo@knowledgehub.ai');
