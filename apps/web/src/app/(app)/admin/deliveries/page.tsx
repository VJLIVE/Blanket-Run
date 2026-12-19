'use client';

import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function AdminDeliveriesPage() {
  return (
    <RoleGate allow={['ADMIN']}>
      <DeliveryBrowser
        eyebrow="Across the network"
        title="Deliveries"
        description="Every collection and delivery across the network. You can cancel a delivery if plans change."
        viewer="admin"
        allowCancel
        searchable
      />
    </RoleGate>
  );
}
