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
import { formatNumber, relativeTimeCompact } from '@/lib/format';
import { NextStepPanel } from './next-step';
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
      <div className="space-y-8" aria-busy="true" aria-label="Loading network overview">
        <PageHeader
          eyebrow="Network operations"
          title="Network overview"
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

  if (error && !data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Network operations" title="Network overview" />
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
        eyebrow="Network operations"
        title="Network overview"
        description="What needs attention today, and what is already moving."
        actions={
          <>
            <ButtonLink href="/admin/requests" variant="accent" size="lg">
              Review requests
            </ButtonLink>
            <Button variant="ghost" size="md" onClick={load} loading={loading} aria-label="Refresh network overview">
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
            <p className="label-caps">Network today</p>
            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Requests</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.requests.total)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Deliveries</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.deliveries.total)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-meta text-muted">Updated</dt>
                <dd className="text-meta text-ink">{relativeTimeCompact(data.generatedAt)}</dd>
              </div>
            </dl>
          </div>
        }
      />

      <MetricStrip columns={4}>
        <Metric
          label="Supplies available"
          value={formatNumber(data.inventory.availableUnits)}
          hint={`${formatNumber(data.inventory.reservedUnits)} promised of ${formatNumber(data.inventory.totalUnits)} total`}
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
        <div className="space-y-7 lg:col-span-7">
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

        <div className="space-y-7 lg:col-span-5">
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

function getNextAction(data: AdminDashboardData) {
  if (data.requests.PENDING > 0) {
    return {
      title: 'Shelter requests need review.',
      body: `${formatNumber(data.requests.PENDING)} request${data.requests.PENDING === 1 ? '' : 's'} are waiting. Review the details before supplies are promised.`,
      href: '/admin/requests',
      label: 'Review requests',
    };
  }
  if (data.deliveries.AVAILABLE > 0) {
    return {
      title: 'Ready deliveries need volunteers.',
      body: `${formatNumber(data.deliveries.AVAILABLE)} delivery${data.deliveries.AVAILABLE === 1 ? '' : 'ies'} can be collected. Check the delivery list and coordinate with volunteers.`,
      href: '/admin/deliveries',
      label: 'View deliveries',
    };
  }
  if (data.inventory.lowStockCount > 0) {
    return {
      title: 'Some supplies are running low.',
      body: `${formatNumber(data.inventory.lowStockCount)} supply line${data.inventory.lowStockCount === 1 ? '' : 's'} are at or below their alert level. Ask centres to replenish them.`,
      href: '/admin/inventory',
      label: 'Review supplies',
    };
  }
  if (data.deliveries.active > 0) {
    return {
      title: 'Deliveries are moving.',
      body: `${formatNumber(data.deliveries.active)} delivery${data.deliveries.active === 1 ? '' : 'ies'} are in progress. Keep an eye on handovers and completion.`,
      href: '/admin/deliveries',
      label: 'Monitor deliveries',
    };
  }
  return {
    title: 'The network is up to date.',
    body: 'Nothing is waiting for review right now. You can still check supplies, people and recent activity.',
    href: '/admin/activity',
    label: 'View activity',
  };
}
