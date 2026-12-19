'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { Delivery, DeliveryStatus } from '@/lib/types';
import { deliveryStatusLabel } from '@/lib/format';
import { api, errorMessage } from '@/lib/api';
import {
  Alert,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
} from '@/components/ui';
import { DeliveryCard } from './delivery-card';

type Viewer = 'admin' | 'centre' | 'shelter' | 'volunteer';

const ALL_STATUSES: DeliveryStatus[] = [
  'AVAILABLE',
  'CLAIMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
];

export function DeliveryBrowser({
  title,
  description,
  eyebrow,
  endpoint = '/deliveries',
  viewer,
  currentUserId,
  fixedStatus,
  statusOptions,
  defaultStatus = '',
  searchable = false,
  allowClaim = false,
  allowProgress = false,
  allowCancel = false,
  emptyTitle = 'No deliveries found',
  emptyDescription = 'Deliveries will appear here once supplies are confirmed.',
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  endpoint?: string;
  viewer: Viewer;
  currentUserId?: string;
  fixedStatus?: DeliveryStatus;
  statusOptions?: Array<{ value: DeliveryStatus | ''; label: string }>;
  defaultStatus?: DeliveryStatus | '';
  searchable?: boolean;
  allowClaim?: boolean;
  allowProgress?: boolean;
  allowCancel?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<DeliveryStatus | ''>(defaultStatus);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!searchable) return;
    const timeout = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput, searchable]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getPage<Delivery>(endpoint, {
        status: fixedStatus ?? (status || undefined),
        ...(searchable && search ? { search } : {}),
        page,
        limit: 20,
      });
      setDeliveries(result.items);
      setPagination(result.pagination);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [endpoint, fixedStatus, status, searchable, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const options =
    statusOptions ??
    (fixedStatus
      ? []
      : [
          { value: '' as const, label: 'All statuses' },
          ...ALL_STATUSES.map((value) => ({ value, label: deliveryStatusLabel(value) })),
        ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={13} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <section aria-label={title} className="space-y-4">
        {searchable || options.length > 0 ? (
          <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
            {searchable ? (
              <div className="min-w-[12rem] flex-1">
                <label htmlFor="delivery-search" className="sr-only">
                  Search deliveries
                </label>
                <div className="relative">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                    aria-hidden="true"
                  />
                  <Input
                    id="delivery-search"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Search deliveries"
                    className="pl-9"
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1" />
            )}
            {options.length > 0 ? (
              <div>
                <label htmlFor="delivery-status" className="sr-only">
                  Filter by status
                </label>
                <Select
                  id="delivery-status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value as DeliveryStatus | '');
                    setPage(1);
                  }}
                  className="min-w-[11rem]"
                >
                  {options.map((option) => (
                    <option key={option.value || 'all'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <p className="ml-auto pb-2 text-label text-subtle">
              {pagination.total} deliver{pagination.total === 1 ? 'y' : 'ies'}
            </p>
          </div>
        ) : null}

        <div className="border-t border-line">
          {loading ? (
            <div className="py-4">
              <SkeletonRows rows={4} />
            </div>
          ) : deliveries.length === 0 ? (
            <EmptyState title={emptyTitle} description={emptyDescription} />
          ) : (
            deliveries.map((delivery) => (
              <DeliveryCard
                key={delivery.id}
                delivery={delivery}
                viewer={viewer}
                currentUserId={currentUserId}
                allowClaim={allowClaim}
                allowProgress={allowProgress}
                allowCancel={allowCancel}
                onChanged={load}
              />
            ))
          )}
        </div>

        {deliveries.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
            label="deliveries"
          />
        ) : null}
      </section>
    </div>
  );
}
