'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { PublicSummary } from '@/lib/types';
import { formatNumber, relativeTimeCompact } from '@/lib/format';
import { getPublicSummary } from '@/lib/public-summary';

export function NetworkMetrics() {
  const [data, setData] = useState<PublicSummary | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(() => {
    let active = true;
    setState('loading');
    getPublicSummary()
      .then((summary) => {
        if (!active) return;
        setData(summary);
        setState('ready');
      })
      .catch(() => {
        if (!active) return;
        setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  if (state === 'error') {
    return <MetricsFallback />;
  }

  if (state === 'loading') {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <p className="text-meta font-semibold text-muted">Checking recorded community activity</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="min-h-24 rounded-control border border-line bg-paper p-3 sm:p-4">
              <span className="block h-3 w-3/4 animate-pulse rounded bg-sunken" />
              <span className="mt-4 block h-7 w-1/3 animate-pulse rounded bg-sunken" />
              <span className="mt-3 block h-3 w-2/3 animate-pulse rounded bg-sunken" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return <MetricsFallback />;
  }

  const network = data.network;
  const hasActivity = Boolean(
    network.availableUnits ||
      network.reservedUnits ||
      network.collectionCentres ||
      network.shelters ||
      network.volunteers ||
      network.fulfilledRequests ||
      network.completedDeliveries,
  );

  return (
    <div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric label="Supplies ready to share" value={formatNumber(network.availableUnits)} hint="Available from local centres" accent />
        <Metric label="Collection centres" value={formatNumber(network.collectionCentres)} hint="Active network centres" />
        <Metric label="Shelters" value={formatNumber(network.shelters)} hint="Active shelter groups" />
        <Metric label="Deliveries completed" value={formatNumber(network.completedDeliveries)} hint="Completed runs" />
      </dl>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-2">
        {hasActivity ? (
          <span className="text-meta text-muted">
            {formatNumber(network.fulfilledRequests)} requests fulfilled ·{' '}
            {formatNumber(network.volunteers)} active volunteers
          </span>
        ) : (
          <span className="max-w-[48ch] text-meta leading-5 text-muted">
            The network is just getting started. The first completed delivery will appear here.
          </span>
        )}
        <span className="text-label text-subtle">
          Updated {relativeTimeCompact(data.generatedAt)}
        </span>
      </div>

      {state === 'ready' && !hasActivity ? (
        <p className="mt-4 rounded-control border-l-4 border-vermilion-500 bg-vermilion-50 p-3 text-body leading-6 text-ink">
          Be one of the first local groups to make a handover possible.{' '}
          <Link href="/register" className="font-semibold underline underline-offset-4">
            Join the network
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}

function MetricsFallback() {
  return (
    <div className="grid gap-4 rounded-control bg-forest-50 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
      <div>
        <p className="text-base font-bold text-forest-700">A clear view of local coordination</p>
        <p className="mt-1 max-w-[58ch] text-body leading-6 text-muted">
          This summary reflects active centres, shelters and volunteers, available stock, and
          completed requests and deliveries recorded in the platform. It does not estimate activity
          or display people&apos;s names.
        </p>
      </div>
      <Link
        href="/register"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-forest-700 px-4 text-meta font-bold text-white hover:bg-forest-600"
      >
        Choose how to take part
      </Link>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-control border border-line bg-paper p-3 sm:p-4">
      <dt className="min-h-9 text-label font-semibold leading-4 text-muted">{label}</dt>
      <dd
        className={`data-number mt-1.5 text-display-xs font-bold leading-none tracking-[-0.04em] sm:text-display-md ${
          accent ? 'text-vermilion-700' : 'text-forest-700'
        }`}
      >
        {value}
      </dd>
      <p className="mt-2 text-meta leading-5 text-muted">{hint}</p>
    </div>
  );
}
