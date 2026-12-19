'use client';

import { useAuth } from '@/components/auth-context';
import { ButtonLink, FullPageLoader } from '@/components/ui';
import type { Role } from '@/lib/types';

export function RoleGate({
  allow,
  children,
}: {
  allow: Role[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader label="Checking access" />;
  if (!user) return null;
  if (!allow.includes(user.role)) {
    return (
      <div className="max-w-xl border-t border-line pt-6">
        <p className="text-label font-medium text-vermilion-700">No access</p>
        <h1 className="mt-3 font-sans text-title font-semibold leading-tight tracking-[-0.02em] sm:text-display-xs">
          This page isn&apos;t available for your role.
        </h1>
        <p className="mt-3 text-body leading-6 text-muted">
          Your account is signed in with different permissions. Go back to your dashboard to
          continue.
        </p>
        <ButtonLink href="/dashboard" variant="primary" size="md" className="mt-6">
          Back to dashboard
        </ButtonLink>
      </div>
    );
  }
  return <>{children}</>;
}
