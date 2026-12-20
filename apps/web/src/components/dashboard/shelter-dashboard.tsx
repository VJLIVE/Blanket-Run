'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type {
  RecentDelivery,
  RecentRequest,
  ShelterDashboard as ShelterDashboardData,
} from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import {
  Alert,
  Button,
  ButtonLink,
  DeliveryStatusPill,
  PriorityPill,
  RequestStatusPill,
  SkeletonRows,
} from '@/components/ui';
import {
  formatDate,
  formatNumber,
  itemLabel,
  relativeTimeCompact,
} from '@/lib/format';
import { requestStatusHint } from '@/lib/status-copy';
import { NextStepPanel } from './next-step';

type NextAction = {
  title: string;
  body: string;
  href: string;
  label: string;
};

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
    return <DashboardSkeleton organisation={user?.organisation?.name ?? 'Your shelter'} />;
  }
  if (error && !data) {
    return (
      <div className="space-y-6">
        <DashboardHeading organisation={user?.organisation?.name ?? 'Your shelter'} />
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
        <DashboardHeading organisation={user?.organisation?.name ?? 'Your shelter'} />
        <Alert tone="info">
          Your account is not linked to a shelter yet. Ask an administrator to connect it before
          requesting supplies.
        </Alert>
      </div>
    );
  }

  const nextAction = getNextAction(data);
  const pendingRequests = data.recentRequests.slice(0, 4);
  const activeDeliveries = data.activeDeliveries.slice(0, 3);
  const movingDeliveries =
    data.deliveries.CLAIMED + data.deliveries.PICKED_UP + data.deliveries.IN_TRANSIT;

  return (
    <div className="space-y-7">
      <header className="border-b border-line pb-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="label-caps">Shelter workspace · {user?.organisation?.name ?? 'Your shelter'}</p>
            <h1 className="mt-3 max-w-[15ch] text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-forest-700 sm:text-display-4xl">
              Your shelter
              <span className="text-vermilion-600">.</span>
            </h1>
            <p className="mt-4 max-w-[44ch] text-body leading-6 text-muted">
              Ask for what you need, follow each handover, and know what is coming next.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/shelter/requests#new-request" variant="accent" size="lg">
              Ask for supplies
            </ButtonLink>
            <ButtonLink href="/shelter/supplies" variant="secondary" size="lg">
              Find supplies
            </ButtonLink>
            <Button
              variant="ghost"
              size="md"
              onClick={load}
              loading={loading}
              aria-label="Refresh shelter dashboard"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </header>

      {error ? <Alert>{error}</Alert> : null}

      <NextStepPanel
        title={nextAction.title}
        body={nextAction.body}
        href={nextAction.href}
        label={nextAction.label}
        aside={
          <div>
            <p className="label-caps">At a glance</p>
            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Open requests</dt>
                <dd className="data-number font-serif text-title-sm text-ink">{formatNumber(data.requests.open)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <dt className="text-meta text-muted">Deliveries in progress</dt>
                <dd className="data-number font-serif text-title-sm text-ink">{formatNumber(data.deliveries.active)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-meta text-muted">Last updated</dt>
                <dd className="text-meta text-ink">
                  {data.generatedAt ? relativeTimeCompact(data.generatedAt) : 'Just now'}
                </dd>
              </div>
            </dl>
          </div>
        }
      />

      <section aria-labelledby="counts-heading" className="overflow-hidden rounded-surface border border-line shadow-card">
        <h2 id="counts-heading" className="sr-only">
          Request and delivery summary
        </h2>
        <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          <SummaryMetric
            label="Open requests"
            value={data.requests.open}
            hint={`${formatNumber(data.requests.PENDING)} waiting for review`}
            accent={data.requests.PENDING > 0}
          />
          <SummaryMetric
            label="Supplies confirmed"
            value={data.requests.ALLOCATED}
            hint="Set aside by a centre"
          />
          <SummaryMetric
            label="On the way"
            value={movingDeliveries}
            hint={`${formatNumber(data.deliveries.AVAILABLE)} waiting for a volunteer`}
          />
          <SummaryMetric
            label="Received"
            value={data.requests.FULFILLED}
            hint={`${formatNumber(data.deliveries.DELIVERED)} deliveries completed`}
          />
        </dl>
      </section>

      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <section aria-labelledby="requests-heading" className="surface-panel p-4 sm:p-5 lg:col-span-7">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-2.5">
            <div>
              <h2 id="requests-heading" className="text-title-sm font-bold leading-tight text-forest-700">
                Your requests
              </h2>
              <p className="mt-1 text-meta text-muted">What you asked for and where it has reached.</p>
            </div>
            <Link
              href="/shelter/requests"
              className="text-meta font-medium text-ink underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-vermilion-700"
            >
              All requests
            </Link>
          </div>

          {pendingRequests.length > 0 ? (
            <ul className="divide-y divide-line">
              {pendingRequests.map((request) => (
                <ShelterRequestRow key={request.id} request={request} />
              ))}
            </ul>
          ) : (
            <div className="border-b border-line py-8">
              <p className="max-w-[24ch] font-serif text-title leading-tight tracking-[-0.02em] text-ink">
                Your first request starts here.
              </p>
              <p className="mt-2 max-w-[48ch] text-body leading-6 text-muted">
                Tell us what your shelter needs this winter. A local collection centre will review
                it before any supplies are promised.
              </p>
              <ButtonLink href="/shelter/requests#new-request" variant="accent" size="sm" className="mt-4">
                Ask for supplies
              </ButtonLink>
            </div>
          )}
        </section>

        <section aria-labelledby="deliveries-heading" className="surface-panel p-4 sm:p-5 lg:col-span-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-2.5">
            <div>
              <h2 id="deliveries-heading" className="text-title-sm font-bold leading-tight text-forest-700">
                Coming to you
              </h2>
              <p className="mt-1 text-meta text-muted">Confirmed deliveries and the volunteer bringing them.</p>
            </div>
            <Link
              href="/shelter/deliveries"
              className="text-meta font-medium text-ink underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-vermilion-700"
            >
              All deliveries
            </Link>
          </div>

          {activeDeliveries.length > 0 ? (
            <ul className="divide-y divide-line">
              {activeDeliveries.map((delivery) => (
                <ShelterDeliveryRow key={delivery.id} delivery={delivery} />
              ))}
            </ul>
          ) : (
            <div className="border-b border-line py-8">
              <p className="max-w-[22ch] font-serif text-title leading-tight tracking-[-0.02em] text-ink">
                Nothing is on the way yet.
              </p>
              <p className="mt-2 max-w-[42ch] text-body leading-6 text-muted">
                When a collection centre confirms your request, the delivery and its volunteer will
                appear here.
              </p>
              <ButtonLink href="/shelter/requests#new-request" variant="secondary" size="sm" className="mt-4">
                Ask for what you need
              </ButtonLink>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-surface border border-forest-100 bg-forest-50 p-4 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:gap-5 sm:p-5">
        <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <h2 className="font-serif text-title-sm leading-tight text-ink">Not sure what is available?</h2>
            <p className="mt-1 max-w-[48ch] text-body leading-6 text-muted">
              Browse supplies local centres have ready to share before you send a request.
            </p>
          </div>
          <ButtonLink href="/shelter/supplies" variant="secondary" size="md">
            Find supplies
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function DashboardHeading({ organisation }: { organisation: string }) {
  return (
    <div>
      <p className="label-caps">Shelter workspace · {organisation}</p>
      <h1 className="mt-3 text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-forest-700 sm:text-display-4xl">
        Your shelter<span className="text-vermilion-600">.</span>
      </h1>
      <p className="mt-4 max-w-[44ch] text-body leading-6 text-muted">
        Ask for what you need, follow each handover, and know what is coming next.
      </p>
    </div>
  );
}

function DashboardSkeleton({ organisation }: { organisation: string }) {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading shelter dashboard">
      <DashboardHeading organisation={organisation} />
      <div className="grid gap-4 border-y border-ink py-5 lg:grid-cols-12">
        <div className="h-32 animate-pulse bg-sunken lg:col-span-8" />
        <div className="h-32 animate-pulse bg-sunken lg:col-span-4" />
      </div>
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse bg-paper" />
        ))}
      </div>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SkeletonRows rows={4} />
        </div>
        <div className="lg:col-span-5">
          <SkeletonRows rows={3} />
        </div>
      </div>
    </div>
  );
}

function SummaryMetric({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: number;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-surface px-3 py-4 sm:px-4 sm:py-5">
      <dt className="text-label font-medium text-muted">{label}</dt>
      <dd className={`data-number mt-1.5 text-display-xs font-bold leading-none tracking-[-0.04em] ${accent ? 'text-vermilion-700' : 'text-forest-700'}`}>
        {formatNumber(value)}
      </dd>
      <p className="mt-2 text-meta leading-5 text-muted">{hint}</p>
    </div>
  );
}

function ShelterRequestRow({ request }: { request: RecentRequest }) {
  const total = request.items.reduce((sum, item) => sum + item.quantity, 0);
  const allocated = request.items.reduce((sum, item) => sum + item.allocatedQuantity, 0);
  const progress = total > 0 ? Math.min(100, Math.round((allocated / total) * 100)) : 0;
  const itemSummary = request.items
    .map((item) => `${item.quantity} ${itemLabel(item.itemType).toLowerCase()}`)
    .join(' · ');

  return (
    <li className="py-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-meta font-semibold text-ink">{request.reference}</p>
            <RequestStatusPill status={request.status} />
          </div>
          <p className="mt-2 text-body leading-6 text-muted">{itemSummary}</p>
          <p className="mt-2 text-meta leading-5 text-subtle">{requestStatusHint(request.status)}</p>
        </div>
        <div className="shrink-0 text-right">
          <PriorityPill priority={request.priority} />
          <p className="mt-2 text-meta text-subtle">
            {request.neededBy ? `Needed ${formatDate(request.neededBy)}` : `Asked ${relativeTimeCompact(request.createdAt)}`}
          </p>
        </div>
      </div>
      <div
        className="mt-3 h-1 bg-sunken"
        role="progressbar"
        aria-label="Request confirmation progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <span className="block h-full bg-vermilion-500" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-label text-subtle">
        <span>
          {allocated > 0 ? `${formatNumber(allocated)} of ${formatNumber(total)} confirmed` : 'No supplies confirmed yet'}
        </span>
        <span>{progress}%</span>
      </div>
    </li>
  );
}

function ShelterDeliveryRow({ delivery }: { delivery: RecentDelivery }) {
  return (
    <li className="py-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-meta font-semibold text-ink">{delivery.reference}</p>
            <DeliveryStatusPill status={delivery.status} />
          </div>
          <p className="mt-2 text-body font-medium text-ink">
            {delivery.allocation.quantity} ×{' '}
            {itemLabel(delivery.allocation.inventoryItem.itemType).toLowerCase()}
            {delivery.allocation.inventoryItem.variant ? (
              <span className="font-normal text-muted"> / {delivery.allocation.inventoryItem.variant}</span>
            ) : null}
          </p>
        </div>
        <p className="shrink-0 text-meta text-subtle">{relativeTimeCompact(delivery.updatedAt)}</p>
      </div>
      <dl className="mt-3 grid gap-2 border-t border-line pt-3 text-meta sm:grid-cols-[1fr_auto]">
        <div>
          <dt className="text-label text-subtle">From</dt>
          <dd className="mt-0.5 text-ink">{delivery.pickupOrganisation.name}</dd>
        </div>
        <div className="sm:text-right">
          <dt className="text-label text-subtle">Volunteer</dt>
          <dd className="mt-0.5 text-ink">
            {delivery.claimedBy?.fullName ?? 'Waiting for a volunteer'}
          </dd>
        </div>
      </dl>
    </li>
  );
}

function getNextAction(data: ShelterDashboardData): NextAction {
  const movingDeliveries =
    data.deliveries.CLAIMED + data.deliveries.PICKED_UP + data.deliveries.IN_TRANSIT;

  if (movingDeliveries > 0) {
    return {
      title: 'Supplies are moving.',
      body: `${formatNumber(movingDeliveries)} delivery${movingDeliveries === 1 ? '' : 'ies'} ${movingDeliveries === 1 ? 'is' : 'are'} on the way. Follow the handover and know when it will reach you.`,
      href: '/shelter/deliveries',
      label: 'Follow deliveries',
    };
  }
  if (data.deliveries.AVAILABLE > 0) {
    return {
      title: 'A delivery is waiting for a volunteer.',
      body: `${formatNumber(data.deliveries.AVAILABLE)} confirmed delivery${data.deliveries.AVAILABLE === 1 ? '' : 'ies'} ${data.deliveries.AVAILABLE === 1 ? 'is' : 'are'} ready to be collected. You can follow the status in your delivery list.`,
      href: '/shelter/deliveries',
      label: 'View deliveries',
    };
  }
  if (data.requests.PENDING > 0) {
    return {
      title: 'A request is waiting for review.',
      body: `${formatNumber(data.requests.PENDING)} request${data.requests.PENDING === 1 ? '' : 's'} need a collection centre to look at the details. You can keep an eye on it in your request list.`,
      href: '/shelter/requests',
      label: 'View your requests',
    };
  }
  if (data.requests.ALLOCATED > 0 || data.requests.APPROVED > 0) {
    return {
      title: 'Your supplies are being prepared.',
      body: 'A collection centre has picked up your request. Confirmed items will appear here as they are set aside for delivery.',
      href: '/shelter/requests',
      label: 'Check request progress',
    };
  }
  if (data.requests.REJECTED > 0) {
    return {
      title: 'One request needs a new plan.',
      body: 'A collection centre could not meet one of your requests. Review the note and ask again for what is still needed.',
      href: '/shelter/requests',
      label: 'Review requests',
    };
  }
  return {
    title: 'Start with what your shelter needs.',
    body: 'Ask for blankets, coats or other winter essentials. A local centre will review your request before anything is promised.',
    href: '/shelter/requests#new-request',
    label: 'Ask for supplies',
  };
}
