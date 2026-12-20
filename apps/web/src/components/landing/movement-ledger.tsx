'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { PublicSummary } from '@/lib/types';
import { formatDate, formatNumber, itemLabel } from '@/lib/format';
import { getPublicSummary } from '@/lib/public-summary';

export function MovementLedger() {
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

  return (
    <section aria-labelledby="recent-deliveries-heading" aria-live="polite" aria-busy={state === 'loading'}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line pb-3">
        <div>
          <h3 id="recent-deliveries-heading" className="text-title-sm font-bold leading-tight text-forest-700">
            Recent completed deliveries
          </h3>
          <p className="mt-1 text-body leading-6 text-muted">
            Public updates show the item, quantity, date and towns involved—not names or contact details.
          </p>
        </div>
      </div>

      {state === 'loading' ? (
        <div className="divide-y divide-line" aria-label="Loading recent deliveries">
          {[0, 1, 2].map((index) => (
            <div key={index} className="space-y-2 py-4">
              <span className="block h-2 w-20 animate-pulse bg-sunken" />
              <span className="block h-3 w-56 max-w-full animate-pulse bg-sunken" />
            </div>
          ))}
        </div>
      ) : state === 'error' ? (
        <div className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-base font-bold text-forest-700">What you&apos;ll find in this record</p>
            <p className="mt-1 max-w-[58ch] text-body leading-6 text-muted">
              Completed deliveries are listed by date, item, quantity and pickup and delivery towns.
              Names and contact details stay out of this public view.
            </p>
          </div>
          <Link
            href="/register?role=volunteer"
            className="inline-flex min-h-11 items-center gap-2 rounded-control font-bold text-forest-700 underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-forest-600"
          >
            Help with a delivery
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : data && data.movements.length > 0 ? (
        <ol className="divide-y divide-line">
          {data.movements.map((movement) => (
            <li
              key={`${movement.reference}-${movement.deliveredAt}`}
              className="grid gap-1.5 py-4 sm:grid-cols-[8.5rem_1fr] sm:gap-5"
            >
              <span className="text-label text-subtle">{formatDate(movement.deliveredAt)}</span>
              <p className="text-body leading-6 text-ink">
                {formatNumber(movement.quantity)} {itemLabel(movement.itemType).toLowerCase()} delivered to{' '}
                <strong className="font-semibold">{movement.destinationCity}</strong>
                <span className="block text-meta text-muted">Collected in {movement.pickupCity}</span>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="grid gap-5 py-7 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="max-w-[22ch] text-title font-bold leading-tight tracking-[-0.02em] text-forest-700">
              No completed deliveries are listed yet.
            </p>
            <p className="mt-2 max-w-[48ch] text-body leading-6 text-muted">
              When supplies are allocated and a volunteer completes a run, the handover will be
              recorded here.
            </p>
          </div>
          <Link
            href="/register?role=volunteer"
            className="inline-flex min-h-11 items-center gap-2 rounded-control font-bold text-forest-700 underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-forest-600"
          >
            Volunteer for a run
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </section>
  );
}
