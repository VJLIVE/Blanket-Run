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
    <section aria-labelledby="recent-deliveries-heading">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-ink pb-2">
        <div>
          <h3 id="recent-deliveries-heading" className="text-[15px] font-semibold text-ink">
            Recent deliveries
          </h3>
          <p className="mt-0.5 text-meta text-muted">
            Real deliveries from the network. Names are kept private.
          </p>
        </div>
        <Link href="/login" className="text-label font-medium text-ink underline underline-offset-4">
          Sign in to see more
        </Link>
      </div>

      {state === 'loading' ? (
        <div className="divide-y divide-line" aria-live="polite" aria-label="Loading recent deliveries">
          {[0, 1, 2].map((index) => (
            <div key={index} className="space-y-2 py-4">
              <span className="block h-2.5 w-24 animate-pulse bg-sunken" />
              <span className="block h-3 w-56 animate-pulse bg-sunken" />
            </div>
          ))}
        </div>
      ) : state === 'error' ? (
        <p className="py-5 text-body leading-6 text-muted">
          Recent deliveries are unavailable right now. You can still sign in to view your
          workspace.
        </p>
      ) : data && data.movements.length > 0 ? (
        <ol className="divide-y divide-line">
          {data.movements.map((movement) => (
            <li
              key={`${movement.reference}-${movement.deliveredAt}`}
              className="grid gap-1 py-4 sm:grid-cols-[8.5rem_1fr] sm:gap-4"
            >
              <span className="text-label text-subtle">{formatDate(movement.deliveredAt)}</span>
              <p className="text-body leading-6 text-ink">
                {formatNumber(movement.quantity)} {itemLabel(movement.itemType).toLowerCase()}{' '}
                delivered to <strong className="font-semibold">{movement.destinationCity}</strong>
                <span className="block text-meta text-muted">Collected in {movement.pickupCity}</span>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-5 text-body leading-6 text-muted">
          No deliveries have been completed yet. The first delivery will appear here.
        </p>
      )}
    </section>
  );
}
