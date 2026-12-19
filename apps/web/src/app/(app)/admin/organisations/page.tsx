'use client';

import { RoleGate } from '@/components/role-gate';
import { OrganisationsManager } from '@/components/organisations/organisations-manager';

export default function AdminOrganisationsPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <OrganisationsManager />
    </RoleGate>
  );
}
