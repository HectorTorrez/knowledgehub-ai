import type { OrganizationMember } from '@knowledgehub/shared-types';

export function memberDisplayName(
  member: Pick<OrganizationMember, 'firstName' | 'lastName'> & {
    email?: string;
  },
): string {
  return (
    `${member.firstName} ${member.lastName}`.trim() || (member.email ?? '')
  );
}
