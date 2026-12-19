'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { AuditEvent } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
} from '@/components/ui';
import { formatDateTime, roleLabel, titleCase } from '@/lib/format';

const ACTION_FILTERS = [
  { value: '', label: 'All activity' },
  { value: 'request.', label: 'Requests' },
  { value: 'delivery.', label: 'Deliveries' },
  { value: 'allocation.', label: 'Supplies set aside' },
  { value: 'inventory.', label: 'Supplies' },
  { value: 'organisation.', label: 'Centres and shelters' },
  { value: 'user.', label: 'People' },
  { value: 'auth.', label: 'Sign-ins' },
];

export function AuditLogList() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', action: '', page: 1 });

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchInput, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getPage<AuditEvent>('/admin/audit-logs', {
        search: filters.search || undefined,
        action: filters.action || undefined,
        page: filters.page,
        limit: 20,
      });
      setEvents(result.items);
      setPagination(result.pagination);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Network activity"
        title="Activity"
        description="A record of requests, deliveries, supplies and account changes."
        actions={
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={13} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <section aria-label="Audit events" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="audit-search" className="sr-only">
              Search activity
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                id="audit-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search activity"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="audit-action" className="sr-only">
              Filter by event type
            </label>
            <Select
              id="audit-action"
              value={filters.action}
              onChange={(event) =>
                setFilters((current) => ({ ...current, action: event.target.value, page: 1 }))
              }
            >
              {ACTION_FILTERS.map((filter) => (
                <option key={filter.value || 'all'} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </Select>
          </div>
          <p className="ml-auto pb-2 text-label text-subtle">
            {pagination.total} change{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="border-t border-line">
          {loading ? (
            <div className="py-4">
              <SkeletonRows rows={6} />
            </div>
          ) : events.length === 0 ? (
            <EmptyState
              title="No activity matches these filters"
              description="Try another kind of activity or clear the search."
            />
          ) : (
            <ol>
              {events.map((event) => (
                <li
                  key={event.id}
                  className="grid gap-2 border-b border-line py-4 last:border-0 sm:grid-cols-[138px_1fr_auto] sm:items-start sm:gap-4"
                >
                  <span className="data-number text-label leading-5 text-subtle">
                    {formatDateTime(event.createdAt)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-meta leading-5 text-ink">{event.summary}</p>
                    <p className="mt-0.5 text-label text-subtle">
                      {event.actor?.fullName ?? 'Blanket Run'}
                      {event.actor?.role ? ` · ${roleLabel(event.actor.role)}` : ''}
                    </p>
                  </div>
                  <Badge tone="neutral">{titleCase(event.action.replace(/\./g, ' '))}</Badge>
                </li>
              ))}
            </ol>
          )}
        </div>

        {events.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="changes"
          />
        ) : null}
      </section>
    </div>
  );
}
