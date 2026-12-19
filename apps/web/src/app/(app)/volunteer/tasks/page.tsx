'use client';

import { useAuth } from '@/components/auth-context';
import { RoleGate } from '@/components/role-gate';
import { DeliveryBrowser } from '@/components/deliveries/delivery-browser';

export default function VolunteerTasksPage() {
  const { user } = useAuth();
  return (
    <RoleGate allow={['VOLUNTEER']}>
      <DeliveryBrowser
        eyebrow="Deliveries needing a volunteer"
        title="Find a delivery"
        description="Take a delivery that works for you. If someone gets there first, we will tell you."
        viewer="volunteer"
        currentUserId={user?.id}
        fixedStatus="AVAILABLE"
        allowClaim
        searchable
        emptyTitle="No deliveries available right now"
        emptyDescription="New deliveries appear when supplies are confirmed for a shelter."
      />
    </RoleGate>
  );
}
