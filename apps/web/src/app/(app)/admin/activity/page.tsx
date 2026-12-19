'use client';

import { RoleGate } from '@/components/role-gate';
import { AuditLogList } from '@/components/audit/audit-list';

export default function AdminActivityPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <AuditLogList />
    </RoleGate>
  );
}
