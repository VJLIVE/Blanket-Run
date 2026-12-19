'use client';

import { RoleGate } from '@/components/role-gate';
import { OrganisationProfile } from '@/components/organisations/organisation-profile';

export default function CentreProfilePage() {
  return (
    <RoleGate allow={['COLLECTION_CENTRE']}>
      <OrganisationProfile />
    </RoleGate>
  );
}
