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
import { formatNumber, relativeTimeCompact } from '@/lib/format';
import { NextStepPanel } from './next-step';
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
      <div className="space-y-8" aria-busy="true" aria-label="Loading collection centre dashboard">
        <PageHeader
          eyebrow={user?.organisation?.name ?? 'Collection centre'}
          title="Your centre"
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

  if (error && !data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={user?.organisation?.name ?? 'Collection centre'} title="Your centre" />
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={load} loading={loading}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  if (!data) return null;

  if (data.unlinked) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Collection centre" title="Your centre" />
        <Alert tone="info">
          Your account is not linked to a collection centre yet. Ask an administrator to connect it.
        </Alert>
      </div>
    );
  }

  const next = getNextAction(data);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={user?.organisation?.name ?? 'Collection centre'}
        title="Your centre"
        description="What you have, what has been asked for, and what needs to go out."
        actions={
          <>
            <ButtonLink href={next.href} variant="accent" size="lg">
              {next.label}
            </ButtonLink>
            {next.href === '/centre/inventory' ? (
              <ButtonLink href="/centre/requests" variant="secondary" size="lg">
                View requests
              </ButtonLink>
            ) : (
              <ButtonLink href="/centre/inventory" variant="secondary" size="lg">
                Add supplies
              </ButtonLink>
            )}
            <Button variant="ghost" size="md" onClick={load} loading={loading} aria-label="Refresh centre dashboard">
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
            <p className="label-caps">Centre today</p>
            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Available supplies</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.inventory.availableUnits)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Promised supplies</dt>
                <dd className="data-number text-title-sm font-bold text-forest-700">{formatNumber(data.inventory.reservedUnits)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-meta text-muted">Updated</dt>
                <dd className="text-meta text-ink">
                  {data.generatedAt ? relativeTimeCompact(data.generatedAt) : 'Just now'}
                </dd>
              </div>
            </dl>
          </div>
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

      <div className="grid gap-7 lg:grid-cols-12">
        <div className="space-y-7 lg:col-span-8">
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

function getNextAction(data: CentreDashboardData) {
  if (data.requests.pending > 0) {
    return {
      title: 'Shelters are asking for supplies.',
      body: `${formatNumber(data.requests.pending)} request${data.requests.pending === 1 ? '' : 's'} need review. Check what they need against what your centre holds.`,
      href: '/centre/requests',
      label: 'Review requests',
    };
  }
  if (data.requests.approved > 0) {
    return {
      title: 'Approved requests are ready to confirm.',
      body: `${formatNumber(data.requests.approved)} request${data.requests.approved === 1 ? '' : 's'} can be matched with your supplies. Confirming sets items aside and creates a delivery.`,
      href: '/centre/requests',
      label: 'Confirm supplies',
    };
  }
  if (data.deliveries.active > 0) {
    return {
      title: 'Pickups need to be ready.',
      body: `${formatNumber(data.deliveries.active)} delivery${data.deliveries.active === 1 ? '' : 'ies'} are leaving your centre. Keep the handover details clear for volunteers.`,
      href: '/centre/deliveries',
      label: 'Prepare pickups',
    };
  }
  if (data.inventory.lowStockCount > 0) {
    return {
      title: 'Some supplies are running low.',
      body: `${formatNumber(data.inventory.lowStockCount)} supply line${data.inventory.lowStockCount === 1 ? '' : 's'} are at or below their alert level. Add what you have before the next request.`,
      href: '/centre/inventory',
      label: 'Add supplies',
    };
  }
  return {
    title: 'Keep your available supplies up to date.',
    body: 'Add what your centre has so shelters can see it and request the right items.',
    href: '/centre/inventory',
    label: 'Add supplies',
  };
}
