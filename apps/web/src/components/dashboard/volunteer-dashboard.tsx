'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { VolunteerDashboard as VolunteerDashboardData } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import {
  Alert,
  Button,
  ButtonLink,
  EmptyState,
  Metric,
  MetricStrip,
  PageHeader,
  SectionCard,
  SkeletonRows,
  TextLink,
} from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { DeliveryCard } from '@/components/deliveries/delivery-card';
import { NextStepPanel } from './next-step';

export function VolunteerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<VolunteerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<VolunteerDashboardData>('/dashboard'));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Loading volunteer dashboard">
        <PageHeader
          eyebrow={user?.fullName ?? 'Volunteer'}
          title="Your deliveries"
          description="Finding available deliveries."
        />
        <div className="grid grid-cols-1 gap-px bg-line md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse bg-paper" />
          ))}
        </div>
        <SectionCard title="Deliveries you can take">
          <SkeletonRows />
        </SectionCard>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={user?.fullName ?? 'Volunteer'} title="Your deliveries" />
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={load} loading={loading}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const next = getNextAction(data);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={user?.fullName ?? 'Volunteer'}
        title="Your deliveries"
        description="Find a delivery, see what to collect, and tell people when it arrives."
        actions={
          <>
            <ButtonLink href={next.href} variant="accent" size="lg">
              {next.label}
            </ButtonLink>
            {next.href === '/volunteer/history' ? (
              <ButtonLink href="/volunteer/tasks" variant="secondary" size="lg">
                Find a delivery
              </ButtonLink>
            ) : (
              <ButtonLink href="/volunteer/history" variant="secondary" size="lg">
                Completed deliveries
              </ButtonLink>
            )}
            <Button variant="ghost" size="md" onClick={load} loading={loading} aria-label="Refresh volunteer dashboard">
              <RefreshCw size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <NextStepPanel
        title={next.title}
        body={next.body}
        href={next.href}
        label={next.label}
        aside={
          <div>
            <p className="label-caps">Your contribution</p>
            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Active deliveries</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.stats.activeDeliveries)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Completed</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.stats.deliveredTotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-meta text-muted">Taken in total</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.stats.claimedTotal)}</dd>
              </div>
            </dl>
          </div>
        }
      />

      <MetricStrip columns={3}>
        <Metric
          label="Deliveries available"
          value={formatNumber(data.stats.availableTasks)}
          hint="Ready for one volunteer"
          accent={data.stats.availableTasks > 0}
        />
        <Metric
          label="Your active deliveries"
          value={formatNumber(data.stats.activeDeliveries)}
          hint="Collected, on the way or waiting to start"
        />
        <Metric
          label="Completed"
          value={formatNumber(data.stats.deliveredTotal)}
          hint={`${formatNumber(data.stats.claimedTotal)} deliveries taken in total`}
        />
      </MetricStrip>

      <SectionCard
        title="Your next steps"
        description="Tell people when you have collected the supplies and when they arrive."
        actions={<TextLink href="/volunteer/deliveries">Manage deliveries</TextLink>}
      >
        {data.activeDeliveries.length === 0 ? (
          <EmptyState
            compact
            title="You have no active deliveries"
            description="Take a delivery below and its next steps will appear here."
          />
        ) : (
          <div>
            {data.activeDeliveries.map((delivery) => (
              <DeliveryCard
                key={delivery.id}
                delivery={delivery}
                viewer="volunteer"
                currentUserId={user?.id}
                allowProgress
                onChanged={load}
              />
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Deliveries you can take"
        description="Choose one that works for you. If someone gets there first, we will tell you."
        actions={<TextLink href="/volunteer/tasks">See all available</TextLink>}
      >
        {data.availableTasks.length === 0 ? (
          <EmptyState
            compact
            title="No deliveries available right now"
            description="New deliveries appear when a shelter's supplies are confirmed."
          />
        ) : (
          <div>
            {data.availableTasks.map((delivery) => (
              <DeliveryCard
                key={delivery.id}
                delivery={delivery}
                viewer="volunteer"
                currentUserId={user?.id}
                allowClaim
                onChanged={load}
              />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function getNextAction(data: VolunteerDashboardData) {
  if (data.stats.activeDeliveries > 0) {
    return {
      title: 'Your delivery needs an update.',
      body: 'You have an active delivery. Let the shelter know when you have collected the supplies and when they arrive.',
      href: '/volunteer/deliveries',
      label: 'Update your delivery',
    };
  }
  if (data.stats.availableTasks > 0) {
    return {
      title: 'A delivery is ready for you.',
      body: `${formatNumber(data.stats.availableTasks)} delivery${data.stats.availableTasks === 1 ? '' : 'ies'} can be taken. Check the collection details before you claim one.`,
      href: '/volunteer/tasks',
      label: 'Find a delivery',
    };
  }
  if (data.stats.deliveredTotal > 0) {
    return {
      title: 'Your completed deliveries are recorded.',
      body: 'Thank you for helping supplies reach a shelter. You can review your completed deliveries or check for new ones.',
      href: '/volunteer/history',
      label: 'View completed deliveries',
    };
  }
  return {
    title: 'No deliveries are available yet.',
    body: 'When a collection centre confirms supplies for a shelter, a delivery will appear here for you to take.',
    href: '/volunteer/tasks',
    label: 'Check available deliveries',
  };
}
