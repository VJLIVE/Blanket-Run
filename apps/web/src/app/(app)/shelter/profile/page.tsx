'use client';

import { RoleGate } from '@/components/role-gate';
import { OrganisationProfile } from '@/components/organisations/organisation-profile';

export default function ShelterProfilePage() {
  return (
    <RoleGate allow={['SHELTER']}>
      <OrganisationProfile />
    </RoleGate>
  );
}
