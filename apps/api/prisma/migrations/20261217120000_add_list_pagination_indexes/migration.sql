CREATE INDEX "Membership_organizationId_createdAt_id_idx" ON "Membership"("organizationId", "createdAt", "id");

CREATE INDEX "OrganizationInvitation_organizationId_createdAt_id_idx" ON "OrganizationInvitation"("organizationId", "createdAt", "id");
