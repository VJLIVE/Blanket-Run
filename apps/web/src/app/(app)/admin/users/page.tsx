'use client';

import { RoleGate } from '@/components/role-gate';
import { UsersManager } from '@/components/users/users-manager';

export default function AdminUsersPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <UsersManager />
    </RoleGate>
  );
}
