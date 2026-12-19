'use client';

import { RoleGate } from '@/components/role-gate';
import { SuppliesBrowser } from '@/components/supplies/supplies-browser';

export default function ShelterSuppliesPage() {
  return (
    <RoleGate allow={['SHELTER']}>
      <SuppliesBrowser />
    </RoleGate>
  );
}
