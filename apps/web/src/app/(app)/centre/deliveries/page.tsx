'use client';

import { useAuth } from '@/components/auth-context';
import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function CentreDeliveriesPage() {
  const { user } = useAuth();
  return (
    <RoleGate allow={['COLLECTION_CENTRE']}>
      <DeliveryBrowser
        eyebrow={user?.organisation?.name ?? 'Collection centre'}
        title="Deliveries"
        description="Deliveries leaving your centre. Follow each collection and delivery, or cancel with a reason if plans change."
        viewer="centre"
        currentUserId={user?.id}
        allowCancel
        searchable
        emptyTitle="No deliveries yet"
        emptyDescription="Deliveries appear here once supplies are confirmed for a shelter."
      />
    </RoleGate>
  );
}
