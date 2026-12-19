'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { InventoryItem } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
} from '@/components/ui';
import { ITEM_TYPES, formatNumber, itemLabel } from '@/lib/format';

export function SuppliesBrowser() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', itemType: '', page: 1 });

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
      const result = await api.getPage<InventoryItem>('/inventory', {
        availableOnly: true,
        search: filters.search || undefined,
        itemType: filters.itemType || undefined,
        page: filters.page,
        limit: 20,
      });
      setItems(result.items);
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
        eyebrow="From local collection centres"
        title="Find supplies"
        description="See what centres can share today. Ask for what you need and follow it through to delivery."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              Refresh
            </Button>
            <ButtonLink href="/shelter/requests" variant="accent" size="sm">
              Ask for supplies
            </ButtonLink>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <section aria-label="Supplies" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="supplies-search" className="sr-only">
              Search supplies
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                id="supplies-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search supplies or a place"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="supplies-type" className="sr-only">
              Filter by item type
            </label>
            <Select
              id="supplies-type"
              value={filters.itemType}
              onChange={(event) =>
                setFilters((current) => ({ ...current, itemType: event.target.value, page: 1 }))
              }
            >
              <option value="">All supplies</option>
              {ITEM_TYPES.map((itemType) => (
                <option key={itemType} value={itemType}>
                  {itemLabel(itemType)}
                </option>
              ))}
            </Select>
          </div>
          <p className="ml-auto pb-2 text-label text-subtle">
            {pagination.total} suppl{pagination.total === 1 ? 'y' : 'ies'}
          </p>
        </div>

        <div className="border-t border-line">
          {loading ? (
            <div className="py-4">
              <SkeletonRows rows={4} />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="No supplies match these filters"
              description="Try another kind of supply, or check back after centres update what they have."
            />
          ) : (
            <>
              <ul className="divide-y divide-line md:hidden">
                {items.map((item) => (
                  <li key={item.id} className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-meta font-medium text-ink">
                          {itemLabel(item.itemType)}
                          {item.variant ? (
                            <span className="font-normal text-subtle"> / {item.variant}</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-label text-subtle">
                          {item.organisation?.name} · {item.organisation?.city}
                        </p>
                      </div>
                      {item.isLowStock ? (
                        <Badge tone="pending">Running low</Badge>
                      ) : (
                        <Badge tone="fulfilled">Available</Badge>
                      )}
                    </div>
                    <p className="mt-2 text-label text-muted">
                      <strong className="text-body font-semibold text-ink">
                        {formatNumber(item.availableQuantity)}
                      </strong>{' '}
                      available
                      {item.description ? ` · ${item.description}` : ''}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[46rem] border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className="table-heading">Supplies</th>
                    <th scope="col" className="table-heading">Available from</th>
                    <th scope="col" className="table-heading text-right">How many</th>
                    <th scope="col" className="table-heading">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-line last:border-0 hover:bg-paper/70">
                      <td className="table-cell">
                        <span className="block text-meta font-medium text-ink">
                          {itemLabel(item.itemType)}
                        </span>
                        <span className="mt-0.5 block text-micro text-subtle">
                          {item.variant || 'Standard'}
                          {item.description ? ` / ${item.description}` : ''}
                        </span>
                      </td>
                      <td className="table-cell">
                        <span className="block text-meta text-ink">{item.organisation?.name}</span>
                        <span className="mt-0.5 block text-micro text-subtle">{item.organisation?.city}</span>
                      </td>
                      <td className="table-cell data-number text-right text-lg font-semibold text-ink">
                        {formatNumber(item.availableQuantity)}
                      </td>
                      <td className="table-cell">
                        {item.isLowStock ? <Badge tone="pending">Running low</Badge> : <Badge tone="fulfilled">Available</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>

        {items.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="supplies"
          />
        ) : null}
      </section>

      <p className="max-w-2xl border-t border-line pt-3 text-label leading-5 text-subtle">
        These amounts update as centres add supplies and promises are confirmed.
      </p>
    </div>
  );
}
