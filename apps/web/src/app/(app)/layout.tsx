'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-context';
import { AppShell } from '@/components/app-shell';
import { FullPageLoader } from '@/components/ui';

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading) {
    return <FullPageLoader />;
  }

  if (!user) {
    return null;
  }

  return <AppShell>{children}</AppShell>;
}
