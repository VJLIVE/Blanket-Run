'use client';

import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function ShelterDeliveriesPage() {
  return (
    <RoleGate allow={['SHELTER']}>
      <DeliveryBrowser
        eyebrow="Coming to your shelter"
        title="Deliveries"
        description="Follow each delivery from the collection centre to your door."
        viewer="shelter"
        emptyTitle="Nothing on the way yet"
        emptyDescription="When supplies are confirmed, the delivery will appear here."
      />
    </RoleGate>
  );
}
