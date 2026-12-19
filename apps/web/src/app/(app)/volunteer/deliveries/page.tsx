'use client';

import { useAuth } from '@/components/auth-context';
import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function VolunteerDeliveriesPage() {
  const { user } = useAuth();
  return (
    <RoleGate allow={['VOLUNTEER']}>
      <DeliveryBrowser
        eyebrow="Your deliveries"
        title="My deliveries"
        description="Update each step as it happens so the centre and shelter know where the supplies are."
        endpoint="/volunteers/me/deliveries"
        viewer="volunteer"
        currentUserId={user?.id}
        allowProgress
        emptyTitle="You have not taken a delivery yet"
        emptyDescription="Find a delivery to get started."
      />
    </RoleGate>
  );
}
