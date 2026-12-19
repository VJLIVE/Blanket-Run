'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AdminDashboard as AdminDashboardData } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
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
  EventsList,
  LowStockList,
  RecentDeliveriesTable,
  RecentRequestsTable,
} from './widgets';

export function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<AdminDashboardData>('/dashboard'));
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
          eyebrow="Network overview"
          title="Dashboard"
          description="Reading today's requests, supplies and deliveries."
        />
        <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse bg-paper" />
          ))}
        </div>
        <div className="grid gap-10 lg:grid-cols-2">
          <SectionCard title="Requests waiting for review">
            <SkeletonRows />
          </SectionCard>
          <SectionCard title="Deliveries in progress">
            <SkeletonRows />
          </SectionCard>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeader title="Dashboard" />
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
        eyebrow="Network overview"
        title="Dashboard"
        description="What needs attention today, and what is already moving."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              Refresh
            </Button>
            <ButtonLink href="/admin/requests" variant="accent" size="sm">
              Review requests
            </ButtonLink>
          </>
        }
      />

      <MetricStrip columns={4}>
        <Metric
          label="Supplies available"
          value={formatNumber(data.inventory.availableUnits)}
          hint={`${formatNumber(data.inventory.reservedUnits)} promised of ${formatNumber(
            data.inventory.totalUnits,
          )} total`}
        />
        <Metric
          label="Requests waiting"
          value={formatNumber(data.requests.PENDING)}
          hint={
            data.requests.PENDING > 0
              ? `${formatNumber(data.requests.APPROVED)} approved and ready to confirm`
              : 'Nothing is waiting for review'
          }
          accent={data.requests.PENDING > 0}
        />
        <Metric
          label="Deliveries in progress"
          value={formatNumber(data.deliveries.active)}
          hint={`${formatNumber(data.deliveries.AVAILABLE)} need a volunteer`}
        />
        <Metric
          label="Supplies running low"
          value={formatNumber(data.inventory.lowStockCount)}
          hint={
            data.inventory.lowStockCount > 0
              ? 'Supplies at or below their alert level'
              : 'Nothing is running low'
          }
          accent={data.inventory.lowStockCount > 0}
        />
      </MetricStrip>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-7">
          <SectionCard
            title="Requests waiting for review"
            description="The oldest requests from shelters."
            actions={<TextLink href="/admin/requests">Review requests</TextLink>}
          >
            <RecentRequestsTable
              requests={data.pendingRequests}
              emptyTitle="Nothing is waiting"
              emptyDescription="New requests will appear here for review."
            />
          </SectionCard>

          <SectionCard
            title="Deliveries in progress"
            description="What volunteers are collecting or delivering now."
            actions={<TextLink href="/admin/deliveries">All deliveries</TextLink>}
          >
            <RecentDeliveriesTable deliveries={data.recentDeliveries} />
          </SectionCard>
        </div>

        <div className="space-y-10 lg:col-span-5">
          <SectionCard
            title="Running low"
            description="Supplies at or below their alert level."
            actions={<TextLink href="/admin/inventory">Review supplies</TextLink>}
          >
            <LowStockList items={data.lowStock} />
          </SectionCard>

          <SectionCard
            title="Recent activity"
            description="The latest changes across the network."
            actions={<TextLink href="/admin/activity">View activity</TextLink>}
          >
            <EventsList
              events={data.recentEvents
                .filter((event) => !event.action.startsWith('auth.'))
                .slice(0, 5)}
            />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
