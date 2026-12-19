'use client';

import { RoleGate } from '@/components/role-gate';
import { RequestList } from '@/components/requests/request-list';

export default function AdminRequestsPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <RequestList mode="admin" />
    </RoleGate>
  );
}
