'use client';

import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function VolunteerHistoryPage() {
  return (
    <RoleGate allow={['VOLUNTEER']}>
      <DeliveryBrowser
        eyebrow="Completed runs"
        title="Delivery history"
        description="Your finished and cancelled deliveries, with the full handoff timeline."
        endpoint="/volunteers/me/deliveries"
        viewer="volunteer"
        statusOptions={[
          { value: 'DELIVERED', label: 'Delivered' },
          { value: 'CANCELLED', label: 'Cancelled' },
        ]}
        defaultStatus="DELIVERED"
        emptyTitle="No completed deliveries yet"
        emptyDescription="Once you finish a run, it will be kept here for your records."
      />
    </RoleGate>
  );
}
