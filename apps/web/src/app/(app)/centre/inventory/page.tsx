'use client';

import { RoleGate } from '@/components/role-gate';
import { InventoryManager } from '@/components/inventory/inventory-manager';

export default function CentreInventoryPage() {
  return (
    <RoleGate allow={['COLLECTION_CENTRE']}>
      <InventoryManager scope="centre" />
    </RoleGate>
  );
}
