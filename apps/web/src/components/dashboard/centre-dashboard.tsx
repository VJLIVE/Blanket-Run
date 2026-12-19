'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { CentreDashboard as CentreDashboardData } from '@/lib/types';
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
import {
  LowStockList,
  RecentDeliveriesTable,
  RecentRequestsTable,
} from './widgets';

export function CentreDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<CentreDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<CentreDashboardData>('/dashboard'));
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
          eyebrow={user?.organisation?.name ?? 'Collection centre'}
          title="Your supplies"
          description="Reading your supplies and requests."
        />
        <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse bg-paper" />
          ))}
        </div>
        <SectionCard title="Requests for your supplies">
          <SkeletonRows />
        </SectionCard>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeader title="Your supplies" />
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
        <PageHeader eyebrow="Collection centre" title="Your supplies" />
        <Alert tone="info">
          Your account is not linked to a collection centre yet. Ask an administrator to connect it.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={user?.organisation?.name ?? 'Collection centre'}
        title="Your supplies"
        description="What you have, what has been asked for, and what needs to go out."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              Refresh
            </Button>
            <ButtonLink href="/centre/inventory" variant="accent" size="sm">
              Add supplies
            </ButtonLink>
          </>
        }
      />

      <MetricStrip columns={4}>
        <Metric
          label="Supplies available"
          value={formatNumber(data.inventory.availableUnits)}
          hint={`${formatNumber(data.inventory.totalUnits)} recorded in total`}
        />
        <Metric
          label="Promised"
          value={formatNumber(data.inventory.reservedUnits)}
          hint="Set aside for shelters"
        />
        <Metric
          label="Requests waiting"
          value={formatNumber(data.requests.pending)}
          hint={`${formatNumber(data.requests.approved)} approved and ready to confirm`}
          accent={data.requests.pending > 0}
        />
        <Metric
          label="Pickups to prepare"
          value={formatNumber(data.deliveries.active)}
          hint={`${formatNumber(data.deliveries.AVAILABLE)} need a volunteer`}
        />
      </MetricStrip>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          <SectionCard
            title="Requests for your supplies"
            description="Requests that match what you hold, plus anything you have already promised."
            actions={<TextLink href="/centre/requests">Review requests</TextLink>}
          >
            <RecentRequestsTable
              requests={data.recentRequests}
              emptyTitle="No requests right now"
              emptyDescription="Requests that match your supplies will appear here."
            />
          </SectionCard>

          <SectionCard
            title="Pickups to prepare"
            description="Deliveries leaving your centre."
            actions={<TextLink href="/centre/deliveries">All pickups</TextLink>}
          >
            <RecentDeliveriesTable
              deliveries={data.recentDeliveries}
              emptyTitle="Nothing to hand over yet"
              emptyDescription="Pickups appear here once supplies are confirmed for a shelter."
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-4">
          <SectionCard
            title="Running low"
            description="Replenish before the next cold snap."
            actions={<TextLink href="/centre/inventory">Add supplies</TextLink>}
          >
            <LowStockList items={data.lowStock} showOrganisation={false} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
