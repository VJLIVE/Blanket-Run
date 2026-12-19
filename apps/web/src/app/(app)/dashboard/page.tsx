'use client';

import { useAuth } from '@/components/auth-context';
import { AdminDashboard } from '@/components/dashboard/admin-dashboard';
import { CentreDashboard } from '@/components/dashboard/centre-dashboard';
import { ShelterDashboard } from '@/components/dashboard/shelter-dashboard';
import { VolunteerDashboard } from '@/components/dashboard/volunteer-dashboard';

export default function DashboardPage() {
  const { user } = useAuth();

  if (!user) return null;

  switch (user.role) {
    case 'ADMIN':
      return <AdminDashboard />;
    case 'COLLECTION_CENTRE':
      return <CentreDashboard />;
    case 'SHELTER':
      return <ShelterDashboard />;
    case 'VOLUNTEER':
      return <VolunteerDashboard />;
    default:
      return null;
  }
}
