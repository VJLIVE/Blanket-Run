'use client';

import { RoleGate } from '@/components/role-gate';
import { InventoryManager } from '@/components/inventory/inventory-manager';

export default function AdminInventoryPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <InventoryManager scope="admin" />
    </RoleGate>
  );
}
