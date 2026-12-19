'use client';

import { RoleGate } from '@/components/role-gate';
import { RequestList } from '@/components/requests/request-list';

export default function CentreRequestsPage() {
  return (
    <RoleGate allow={['COLLECTION_CENTRE']}>
      <RequestList mode="centre" />
    </RoleGate>
  );
}
