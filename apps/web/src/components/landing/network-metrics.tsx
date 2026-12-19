'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { PublicSummary } from '@/lib/types';
import { formatNumber, relativeTimeCompact } from '@/lib/format';
import { getPublicSummary } from '@/lib/public-summary';
import { Metric, MetricStrip } from '@/components/ui';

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

  const network = data?.network;

  return (
    <div>
      <MetricStrip columns={4}>
        <Metric
          label="Supplies ready to share"
          value={network ? formatNumber(network.availableUnits) : '…'}
          hint="Available from local centres"
          accent
        />
        <Metric
          label="Collection centres"
          value={network ? formatNumber(network.collectionCentres) : '…'}
          hint="Sharing supplies"
        />
        <Metric
          label="Shelters supported"
          value={network ? formatNumber(network.shelters) : '…'}
          hint="Receiving supplies"
        />
        <Metric
          label="Deliveries completed"
          value={network ? formatNumber(network.completedDeliveries) : '…'}
          hint="Completed deliveries"
        />
      </MetricStrip>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-meta text-muted">
        {state === 'ready' && data && network ? (
          <>
            <span>
              {formatNumber(network.fulfilledRequests)} requests completed ·{' '}
              {formatNumber(network.volunteers)} volunteers helping
            </span>
            <span className="text-subtle">Updated {relativeTimeCompact(data.generatedAt)}</span>
          </>
        ) : state === 'error' ? (
          <span>
            Community numbers are unavailable right now.{' '}
            <Link href="/login" className="font-medium text-ink underline underline-offset-4">
              Sign in
            </Link>{' '}
            to see your dashboard.
          </span>
        ) : (
          <span>Checking community numbers…</span>
        )}
      </div>
    </div>
  );
}
