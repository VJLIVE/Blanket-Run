'use client';

import { useState } from 'react';
import { RoleGate } from '@/components/role-gate';
import { NewRequestForm } from '@/components/requests/new-request-form';
import { RequestList } from '@/components/requests/request-list';

export default function ShelterRequestsPage() {
  const [refreshToken, setRefreshToken] = useState(0);

  return (
    <RoleGate allow={['SHELTER']}>
      <RequestList
        mode="shelter"
        refreshToken={refreshToken}
        intro={<NewRequestForm onCreated={() => setRefreshToken((token) => token + 1)} />}
      />
    </RoleGate>
  );
}
