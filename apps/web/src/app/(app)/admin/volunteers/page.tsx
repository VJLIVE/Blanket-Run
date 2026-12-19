'use client';

import { RoleGate } from '@/components/role-gate';
import { VolunteersList } from '@/components/volunteers/volunteers-list';

export default function AdminVolunteersPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <VolunteersList />
    </RoleGate>
  );
}
