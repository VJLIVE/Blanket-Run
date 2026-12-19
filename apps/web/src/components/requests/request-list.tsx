'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { Priority, RequestRecord } from '@/lib/types';
import { priorityLabel, requestStatusLabel } from '@/lib/format';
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
import { RequestCard } from './request-card';

type RequestMode = 'admin' | 'centre' | 'shelter';

const eyebrow: Record<RequestMode, string> = {
  admin: 'Requests from shelters',
  centre: 'For your centre',
  shelter: 'Your organisation',
};

export function RequestList({
  mode,
  refreshToken = 0,
  intro,
}: {
  mode: RequestMode;
  refreshToken?: number;
  intro?: React.ReactNode;
}) {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ status: '', priority: '', search: '', page: 1 });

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
      const result = await api.getPage<RequestRecord>('/requests', {
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        search: filters.search || undefined,
        page: filters.page,
        limit: 20,
      });
      setRequests(result.items);
      setPagination(result.pagination);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={eyebrow[mode]}
        title={
          mode === 'centre' ? 'Requests' : mode === 'shelter' ? 'My requests' : 'Supply requests'
        }
        description={
          mode === 'shelter'
            ? 'Ask for supplies and follow each request through to delivery.'
            : mode === 'centre'
              ? 'Requests that match your supplies, plus anything you have already promised.'
              : 'Review what shelters need and confirm supplies from local centres.'
        }
        actions={
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={13} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      {intro}

      <section aria-label="Requests" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="request-search" className="sr-only">
              Search requests
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                id="request-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search requests"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="request-status" className="sr-only">
              Filter by status
            </label>
            <Select
              id="request-status"
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))
              }
            >
              <option value="">All statuses</option>
              {(['PENDING', 'APPROVED', 'ALLOCATED', 'FULFILLED', 'REJECTED', 'CANCELLED'] as const).map(
                (status) => (
                  <option key={status} value={status}>
                    {requestStatusLabel(status)}
                  </option>
                ),
              )}
            </Select>
          </div>
          <div>
            <label htmlFor="request-priority" className="sr-only">
              Filter by priority
            </label>
            <Select
              id="request-priority"
              value={filters.priority}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  priority: event.target.value as Priority | '',
                  page: 1,
                }))
              }
            >
              <option value="">Any urgency</option>
              {(['CRITICAL', 'HIGH', 'NORMAL', 'LOW'] as const).map((priority) => (
                <option key={priority} value={priority}>
                  {priorityLabel(priority)}
                </option>
              ))}
            </Select>
          </div>
          <p className="ml-auto pb-2 text-label text-subtle">
            {pagination.total} request{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="border-t border-line">
          {loading ? (
            <div className="py-4">
              <SkeletonRows rows={5} />
            </div>
          ) : requests.length === 0 ? (
            <EmptyState
              title="No requests match these filters"
              description="Try a different status or clear the search."
            />
          ) : (
            requests.map((request) => (
              <RequestCard key={request.id} request={request} mode={mode} onChanged={load} />
            ))
          )}
        </div>

        {requests.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="requests"
          />
        ) : null}
      </section>
    </div>
  );
}
