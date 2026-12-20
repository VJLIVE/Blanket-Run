'use client';

import { RoleGate } from '@/components/role-gate';
import { useAuth } from '@/components/auth-context';
import { ButtonLink, PageHeader, SectionCard } from '@/components/ui';
import { formatDate } from '@/lib/format';

export default function VolunteerProfilePage() {
  const { user } = useAuth();

  return (
    <RoleGate allow={['VOLUNTEER']}>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Volunteer account"
          title="Your profile"
          description="The contact details used to coordinate your deliveries."
          actions={
            <ButtonLink href="/volunteer/tasks" variant="accent" size="lg">
              Find a delivery
            </ButtonLink>
          }
        />

        <SectionCard
          title="Your details"
          description="These details come from your Blanket Run account."
          className="max-w-3xl"
        >
          <dl className="divide-y divide-line border-b border-line">
            <ProfileDetail label="Name" value={user?.fullName ?? '-'} />
            <ProfileDetail label="Email address" value={user?.email ?? '-'} />
            <ProfileDetail label="Phone number" value={user?.phone || 'Not provided'} />
            {user?.createdAt ? (
              <ProfileDetail label="Member since" value={formatDate(user.createdAt)} />
            ) : null}
          </dl>
          <p className="mt-4 max-w-[60ch] text-meta leading-5 text-muted">
            Need to change your details? Contact your network administrator so they can update your
            account.
          </p>
        </SectionCard>

        <section className="border-t border-line pt-5">
          <h2 className="font-serif text-title-sm leading-tight tracking-[-0.02em] text-ink">
            Your contribution
          </h2>
          <p className="mt-1 max-w-[52ch] text-meta leading-5 text-muted">
            See deliveries you have taken and the ones you have completed.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href="/volunteer/deliveries" variant="secondary">
              My deliveries
            </ButtonLink>
            <ButtonLink href="/volunteer/history" variant="secondary">
              Delivery history
            </ButtonLink>
          </div>
        </section>
      </div>
    </RoleGate>
  );
}

function ProfileDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-meta text-muted">{label}</dt>
      <dd className="break-words text-body font-medium text-ink">{value}</dd>
    </div>
  );
}
