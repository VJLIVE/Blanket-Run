'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  Archive,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import { useToast } from '@/components/toast';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
  Textarea,
} from '@/components/ui';
import { ITEM_TYPES, formatDateTime, formatNumber, itemLabel } from '@/lib/format';
import type { InventoryItem, ItemType, Organisation } from '@/lib/types';

interface InventoryFormState {
  organisationId: string;
  itemType: ItemType;
  variant: string;
  description: string;
  totalQuantity: string;
  lowStockThreshold: string;
}

const emptyForm = (organisationId = ''): InventoryFormState => ({
  organisationId,
  itemType: 'BLANKET',
  variant: '',
  description: '',
  totalQuantity: '0',
  lowStockThreshold: '5',
});

export function InventoryManager({ scope }: { scope: 'admin' | 'centre' }) {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', itemType: '', availableOnly: false, page: 1 });
  const [organisationFilter, setOrganisationFilter] = useState('');
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [organisationsLoading, setOrganisationsLoading] = useState(false);
  const [organisationsError, setOrganisationsError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<InventoryFormState>(emptyForm(user?.organisationId ?? ''));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchInput, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const loadOrganisations = useCallback(async () => {
    if (scope !== 'admin') return;
    setOrganisationsLoading(true);
    setOrganisationsError(null);
    try {
      const result = await api.getPage<Organisation>('/organisations', {
        type: 'COLLECTION_CENTRE',
        isActive: true,
        limit: 100,
        page: 1,
      });
      setOrganisations(result.items);
    } catch (caught) {
      setOrganisationsError(errorMessage(caught));
    } finally {
      setOrganisationsLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void loadOrganisations();
  }, [loadOrganisations]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getPage<InventoryItem>('/inventory', {
        search: filters.search || undefined,
        itemType: filters.itemType || undefined,
        availableOnly: filters.availableOnly || undefined,
        organisationId:
          scope === 'admin' ? organisationFilter || undefined : user?.organisationId ?? undefined,
        page: filters.page,
        limit: 20,
        includeInactive: scope === 'admin' ? true : undefined,
      });
      setItems(result.items);
      setPagination(result.pagination);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [filters, organisationFilter, scope, user?.organisationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(user?.organisationId ?? organisations[0]?.id ?? ''));
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setForm({
      organisationId: item.organisationId,
      itemType: item.itemType,
      variant: item.variant,
      description: item.description ?? '',
      totalQuantity: String(item.totalQuantity),
      lowStockThreshold: String(item.lowStockThreshold),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const totalQuantity = Number(form.totalQuantity);
    const lowStockThreshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(totalQuantity) || totalQuantity < 0) {
      setFormError('Total quantity must be a whole number of zero or more.');
      return;
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      setFormError('The alert level must be zero or more.');
      return;
    }
    if (scope === 'admin' && !form.organisationId) {
      setFormError('Choose the collection centre for these supplies.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/inventory/${editing.id}`, {
          variant: form.variant,
          description: form.description || undefined,
          totalQuantity: Math.trunc(totalQuantity),
          lowStockThreshold: Math.trunc(lowStockThreshold),
        });
        toast.success('Supplies updated', 'The available amount has been recalculated.');
      } else {
        await api.post('/inventory', {
          organisationId: scope === 'admin' ? form.organisationId : undefined,
          itemType: form.itemType,
          variant: form.variant,
          description: form.description || undefined,
          totalQuantity: Math.trunc(totalQuantity),
          lowStockThreshold: Math.trunc(lowStockThreshold),
        });
        toast.success('Supplies added', 'Shelters can now see what you have available.');
      }
      closeForm();
      await load();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (item: InventoryItem, isActive: boolean) => {
    setBusyId(item.id);
    setError(null);
    try {
      await api.patch(`/inventory/${item.id}`, { isActive });
      toast.success(isActive ? 'Supplies shown to shelters' : 'Supplies hidden from shelters');
      await load();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not update these supplies', message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: InventoryItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      await api.del(`/inventory/${item.id}`);
      toast.success('Supplies removed');
      setDeleteTarget(null);
      await load();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not remove these supplies', message);
      setDeleteTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const organisationOptions = useMemo(() => organisations, [organisations]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={scope === 'admin' ? 'Supplies across the network' : 'Your supplies'}
        title="Supplies"
        description={
          scope === 'admin'
            ? 'Add what each centre has, adjust quantities and keep availability accurate.'
            : 'Add what you have, adjust quantities and keep availability accurate.'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={openCreate}
              disabled={scope === 'admin' && (organisationsLoading || organisations.length === 0)}
            >
              <Plus size={14} aria-hidden="true" />
              Add supplies
            </Button>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {organisationsError ? (
        <Alert>
          Could not load collection centres: {organisationsError}{' '}
          <button
            type="button"
            onClick={loadOrganisations}
            className="ml-1 font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </Alert>
      ) : scope === 'admin' && !organisationsLoading && organisations.length === 0 ? (
        <Alert tone="info">Add an active collection centre before recording supplies.</Alert>
      ) : null}

      {formOpen ? (
        <section className="surface-panel p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-sans text-title-sm font-semibold leading-tight text-ink">
                {editing ? `Edit ${itemLabel(editing.itemType)}` : 'Add supplies'}
              </h2>
              <p className="mt-1 text-meta text-muted">
                {editing
                  ? 'The total cannot be lower than what is already promised.'
                  : 'Add one line per item and size or type.'}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={closeForm}>
              Close
            </Button>
          </div>
          <form onSubmit={submit} className="mt-4 space-y-4">
            {formError ? <Alert>{formError}</Alert> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              {scope === 'admin' ? (
                <Field label="Collection centre" htmlFor="inventory-organisation" required>
                  <Select
                    id="inventory-organisation"
                    value={form.organisationId}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, organisationId: event.target.value }))
                    }
                    disabled={Boolean(editing)}
                    required
                  >
                    <option value="">Select a centre</option>
                    {organisationOptions.map((organisation) => (
                      <option key={organisation.id} value={organisation.id}>
                        {organisation.name} · {organisation.city}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <Field label="Item" htmlFor="inventory-item-type" required>
                <Select
                  id="inventory-item-type"
                  value={form.itemType}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, itemType: event.target.value as ItemType }))
                  }
                  disabled={Boolean(editing)}
                >
                  {ITEM_TYPES.map((itemType) => (
                    <option key={itemType} value={itemType}>
                      {itemLabel(itemType)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Size or type (optional)" htmlFor="inventory-variant" hint="e.g. adult, single, size L">
                <Input
                  id="inventory-variant"
                  value={form.variant}
                  maxLength={80}
                  onChange={(event) => setForm((current) => ({ ...current, variant: event.target.value }))}
                />
              </Field>
              <Field label="Total you have" htmlFor="inventory-total" required>
                <Input
                  id="inventory-total"
                  type="number"
                  min={0}
                  step={1}
                  value={form.totalQuantity}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, totalQuantity: event.target.value }))
                  }
                  required
                />
              </Field>
              <Field label="Tell me when this gets low" htmlFor="inventory-threshold" hint="We will flag it when this many are left.">
                <Input
                  id="inventory-threshold"
                  type="number"
                  min={0}
                  step={1}
                  value={form.lowStockThreshold}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, lowStockThreshold: event.target.value }))
                  }
                />
              </Field>
              <Field label="Notes (optional)" htmlFor="inventory-description" className="sm:col-span-2">
                <Textarea
                  id="inventory-description"
                  value={form.description}
                  maxLength={500}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, description: event.target.value }))
                  }
                />
              </Field>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" loading={saving}>
                <PackagePlus size={15} aria-hidden="true" />
                {editing ? 'Save changes' : 'Add supplies'}
              </Button>
              <Button type="button" variant="ghost" onClick={closeForm}>
                Cancel
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-surface border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-end gap-3 border-b border-line bg-paper p-3 sm:p-4">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="inventory-search" className="sr-only">
              Search inventory
            </label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
              <Input
                id="inventory-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search supplies"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="inventory-type-filter" className="sr-only">
              Filter by item type
            </label>
            <Select
              id="inventory-type-filter"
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
          {scope === 'admin' ? (
            <div>
              <label htmlFor="inventory-org-filter" className="sr-only">
                Filter by centre
              </label>
              <Select
                id="inventory-org-filter"
                value={organisationFilter}
                onChange={(event) => {
                  setOrganisationFilter(event.target.value);
                  setFilters((current) => ({ ...current, page: 1 }));
                }}
              >
                <option value="">All centres</option>
                {organisationOptions.map((organisation) => (
                  <option key={organisation.id} value={organisation.id}>
                    {organisation.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <label className="flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-3 text-meta font-semibold text-muted">
            <input
              type="checkbox"
              checked={filters.availableOnly}
              onChange={(event) =>
                setFilters((current) => ({ ...current, availableOnly: event.target.checked, page: 1 }))
              }
              className="h-4 w-4 accent-vermilion-500"
            />
            Available only
          </label>
        </div>

        {loading ? (
          <div className="p-4">
            <SkeletonRows rows={6} />
          </div>
        ) : items.length === 0 ? (
          <div>
            <EmptyState
              title="No supplies found"
              description="Adjust the filters or add the first item."
              action={
                <Button variant="accent" size="sm" onClick={openCreate}>
                  <Plus size={14} aria-hidden="true" />
                  Add supplies
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line px-3 md:hidden">
              {items.map((item) => (
                <li key={item.id} className={clsx('py-4', !item.isActive && 'opacity-70')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-meta font-medium text-ink">
                        {itemLabel(item.itemType)}
                        {item.variant ? (
                          <span className="font-normal text-subtle"> / {item.variant}</span>
                        ) : null}
                      </p>
                      {scope === 'admin' ? (
                        <p className="mt-0.5 text-label text-subtle">{item.organisation?.name}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      {!item.isActive ? <Badge tone="cancelled">Hidden</Badge> : null}
                      {item.isLowStock ? <Badge tone="pending">Running low</Badge> : null}
                      {item.isActive && !item.isLowStock ? (
                        <Badge tone="fulfilled">Available</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2 text-label text-muted">
                    <strong className="font-semibold text-ink">
                      {formatNumber(item.availableQuantity)}
                    </strong>{' '}
                    available · {formatNumber(item.reservedQuantity)} promised ·{' '}
                    {formatNumber(item.totalQuantity)} total
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {deleteTarget === item.id ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={busyId === item.id}
                          onClick={() => remove(item)}
                        >
                          Confirm delete
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                          Go back
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
                          Edit
                        </Button>
                        {scope === 'admin' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={busyId === item.id}
                            onClick={() => setActive(item, !item.isActive)}
                          >
                            {item.isActive ? 'Hide' : 'Show'}
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(item.id)}
                          aria-label={`Delete ${itemLabel(item.itemType)}`}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto p-3 md:block">
            <table className="w-full min-w-[52rem] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className="table-heading">Item</th>
                  {scope === 'admin' ? <th scope="col" className="table-heading">Centre</th> : null}
                  <th scope="col" className="table-heading text-right">Total</th>
                  <th scope="col" className="table-heading text-right">Promised</th>
                  <th scope="col" className="table-heading text-right">Available</th>
                  <th scope="col" className="table-heading">Status</th>
                  <th scope="col" className="table-heading">Updated</th>
                  <th scope="col" className="table-heading text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className={clsx('border-b border-line last:border-0 hover:bg-paper/70', !item.isActive && 'bg-paper/40')}>
                    <td className="table-cell">
                      <span className="block font-medium">{itemLabel(item.itemType)}</span>
                      <span className="block text-micro text-subtle">
                        {item.variant || 'Standard'}
                        {item.description ? ` · ${item.description}` : ''}
                      </span>
                    </td>
                    {scope === 'admin' ? (
                      <td className="table-cell text-muted">{item.organisation?.name}</td>
                    ) : null}
                    <td className="table-cell data-number text-right">{formatNumber(item.totalQuantity)}</td>
                    <td className="table-cell data-number text-right">{formatNumber(item.reservedQuantity)}</td>
                    <td className="table-cell data-number text-right font-semibold">
                      {formatNumber(item.availableQuantity)}
                    </td>
                    <td className="table-cell">
                      <div className="flex flex-wrap gap-1.5">
                        {!item.isActive ? <Badge tone="cancelled">Hidden</Badge> : null}
                        {item.isLowStock ? <Badge tone="pending">Running low</Badge> : null}
                        {item.isActive && !item.isLowStock ? <Badge tone="fulfilled">Available</Badge> : null}
                      </div>
                    </td>
                    <td className="table-cell text-micro text-subtle">{formatDateTime(item.updatedAt)}</td>
                    <td className="table-cell">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {deleteTarget === item.id ? (
                          <>
                            <Button
                              variant="danger"
                              size="sm"
                              loading={busyId === item.id}
                              onClick={() => remove(item)}
                            >
                              Confirm delete
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                              Go back
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
                              <Pencil size={13} aria-hidden="true" />
                              Edit
                            </Button>
                            {scope === 'admin' ? (
                              <Button
                                variant={item.isActive ? 'ghost' : 'secondary'}
                                size="sm"
                                loading={busyId === item.id}
                                onClick={() => setActive(item, !item.isActive)}
                              >
                                <Archive size={13} aria-hidden="true" />
                                {item.isActive ? 'Hide' : 'Show'}
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(item.id)}
                              aria-label={`Delete ${itemLabel(item.itemType)}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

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
    </div>
  );
}
