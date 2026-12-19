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
      <div className="space-y-8">
        <PageHeader
          eyebrow={user?.fullName}
          title="Where you can help"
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

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeader title="Where you can help" />
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={user?.fullName ?? 'Volunteer'}
        title="Where you can help"
        description="Find a delivery, see what to collect, and tell people when it arrives."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              Refresh
            </Button>
            <ButtonLink href="/volunteer/tasks" variant="accent" size="sm">
              Find a delivery
            </ButtonLink>
          </>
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

      <SectionCard
        title="Your next steps"
        description="Tell people when you have collected the supplies and when they arrive."
        actions={<TextLink href="/volunteer/deliveries">Manage deliveries</TextLink>}
      >
        {data.activeDeliveries.length === 0 ? (
          <EmptyState
            compact
            title="You have no active deliveries"
            description="Take a delivery above and its next steps will appear here."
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

      <div className="flex justify-end">
        <TextLink href="/volunteer/history">View completed deliveries</TextLink>
      </div>
    </div>
  );
}
