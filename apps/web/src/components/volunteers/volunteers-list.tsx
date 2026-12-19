'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { VolunteerSummary } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
} from '@/components/ui';
import { formatDate } from '@/lib/format';

export function VolunteersList() {
  const [volunteers, setVolunteers] = useState<VolunteerSummary[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', isActive: '', page: 1 });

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
      const result = await api.getPage<VolunteerSummary>('/volunteers', {
        search: filters.search || undefined,
        isActive: filters.isActive === '' ? undefined : filters.isActive,
        page: filters.page,
        limit: 20,
      });
      setVolunteers(result.items);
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
        eyebrow="Volunteer network"
        title="Volunteers"
        description="Who is available, what they have delivered and how to reach them."
        actions={
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={13} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <section aria-label="Volunteers" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="volunteers-search" className="sr-only">
              Search volunteers
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                id="volunteers-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search name or email"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="volunteers-status" className="sr-only">
              Filter by status
            </label>
            <Select
              id="volunteers-status"
              value={filters.isActive}
              onChange={(event) =>
                setFilters((current) => ({ ...current, isActive: event.target.value, page: 1 }))
              }
            >
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Paused</option>
            </Select>
          </div>
          <p className="ml-auto pb-2 text-label text-subtle">
            {pagination.total} volunteer{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="border-t border-line">
          {loading ? (
            <div className="py-4">
              <SkeletonRows rows={6} />
            </div>
          ) : volunteers.length === 0 ? (
            <EmptyState
              title="No volunteers found"
              description="Volunteers appear here after they register."
            />
          ) : (
            <>
              <ul className="divide-y divide-line md:hidden">
                {volunteers.map((volunteer) => (
                  <li key={volunteer.id} className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={volunteer.fullName} />
                        <div className="min-w-0">
                          <p className="text-meta font-medium text-ink">{volunteer.fullName}</p>
                          <p className="mt-0.5 truncate text-label text-subtle">{volunteer.email}</p>
                        </div>
                      </div>
                      <Badge tone={volunteer.isActive ? 'fulfilled' : 'cancelled'}>
                        {volunteer.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </div>
                    <p className="mt-2 text-label text-muted">
                      {volunteer.stats.active} on a delivery · {volunteer.stats.delivered} delivered ·{' '}
                      {volunteer.stats.total} taken
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[48rem] border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className="table-heading">Volunteer</th>
                    <th scope="col" className="table-heading">Status</th>
                    <th scope="col" className="table-heading text-right">On a delivery</th>
                    <th scope="col" className="table-heading text-right">Delivered</th>
                    <th scope="col" className="table-heading text-right">Cancelled</th>
                    <th scope="col" className="table-heading text-right">Taken</th>
                    <th scope="col" className="table-heading">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {volunteers.map((volunteer) => (
                    <tr key={volunteer.id} className="border-b border-line last:border-0 hover:bg-paper/70">
                      <td className="table-cell">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={volunteer.fullName} />
                          <div>
                            <p className="text-meta font-medium text-ink">{volunteer.fullName}</p>
                            <p className="mt-0.5 text-micro text-subtle">{volunteer.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell">
                        <Badge tone={volunteer.isActive ? 'fulfilled' : 'cancelled'}>
                          {volunteer.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </td>
                      <td className="table-cell data-number text-right">{volunteer.stats.active}</td>
                      <td className="table-cell data-number text-right text-moss-700">
                        {volunteer.stats.delivered}
                      </td>
                      <td className="table-cell data-number text-right text-muted">
                        {volunteer.stats.cancelled}
                      </td>
                      <td className="table-cell data-number text-right">{volunteer.stats.total}</td>
                      <td className="table-cell text-micro text-subtle">{formatDate(volunteer.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>

        {volunteers.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="volunteers"
          />
        ) : null}
      </section>
    </div>
  );
}
