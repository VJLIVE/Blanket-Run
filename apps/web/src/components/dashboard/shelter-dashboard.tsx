'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ShelterDashboard as ShelterDashboardData } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import {
  Alert,
  Button,
  ButtonLink,
  Metric,
  MetricStrip,
  PageHeader,
  SectionCard,
  SkeletonRows,
  TextLink,
} from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { RecentDeliveriesTable, RecentRequestsTable } from './widgets';

export function ShelterDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<ShelterDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<ShelterDashboardData>('/dashboard'));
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
          eyebrow={user?.organisation?.name ?? 'Shelter'}
          title="Your requests"
          description="Reading your requests and deliveries."
        />
        <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse bg-paper" />
          ))}
        </div>
        <SectionCard title="Your recent requests">
          <SkeletonRows />
        </SectionCard>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeader title="Your requests" />
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  if (!data) return null;

  if (data.unlinked) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Shelter" title="Your requests" />
        <Alert tone="info">
          Your account is not linked to a shelter yet. Ask an administrator to connect it.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={user?.organisation?.name ?? 'Shelter'}
        title="Your requests"
        description="Ask for what you need, follow each request, and see what is on its way."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              Refresh
            </Button>
            <ButtonLink href="/shelter/requests" variant="accent" size="sm">
              Ask for supplies
            </ButtonLink>
          </>
        }
      />

      <MetricStrip columns={4}>
        <Metric
          label="Open requests"
          value={formatNumber(data.requests.open)}
          hint={`${formatNumber(data.requests.PENDING)} waiting for review`}
          accent={data.requests.PENDING > 0}
        />
        <Metric
          label="Supplies confirmed"
          value={formatNumber(data.requests.ALLOCATED)}
          hint="Set aside and being prepared"
        />
        <Metric
          label="On the way"
          value={formatNumber(data.deliveries.active)}
          hint={`${formatNumber(data.deliveries.AVAILABLE)} not picked up yet`}
        />
        <Metric
          label="Completed"
          value={formatNumber(data.requests.FULFILLED)}
          hint={`${formatNumber(data.deliveries.DELIVERED)} deliveries received`}
        />
      </MetricStrip>

      <div className="space-y-10">
        <SectionCard
          title="Your recent requests"
          description="What you asked for and where it has reached."
          actions={
            <>
              <TextLink href="/shelter/supplies">Find supplies</TextLink>
              <TextLink href="/shelter/requests">All requests</TextLink>
            </>
          }
        >
          <RecentRequestsTable
            requests={data.recentRequests}
            showOrganisation={false}
            emptyTitle="You have not asked for anything yet"
            emptyDescription="Ask for supplies and your requests will appear here."
          />
        </SectionCard>

        <SectionCard
          title="Coming to you"
          description="Deliveries addressed to your shelter. Volunteers update each step."
          actions={<TextLink href="/shelter/deliveries">All deliveries</TextLink>}
        >
          <RecentDeliveriesTable
            deliveries={data.activeDeliveries}
            emptyTitle="Nothing on the way yet"
            emptyDescription="When supplies are confirmed, the delivery will appear here."
          />
        </SectionCard>
      </div>
    </div>
  );
}
