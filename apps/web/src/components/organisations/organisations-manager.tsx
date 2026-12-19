'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search } from 'lucide-react';
import type { Organisation, OrganisationType } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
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
import { formatDate, formatNumber } from '@/lib/format';
import {
  OrganisationFields,
  OrganisationFormValues,
  emptyOrganisationForm,
  organisationToForm,
} from './organisation-form';

export function OrganisationsManager() {
  const toast = useToast();
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', type: '', isActive: '', page: 1 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Organisation | null>(null);
  const [values, setValues] = useState<OrganisationFormValues>(emptyOrganisationForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      const result = await api.getPage<Organisation>('/organisations', {
        search: filters.search || undefined,
        type: filters.type || undefined,
        isActive: filters.isActive === '' ? undefined : filters.isActive,
        page: filters.page,
        limit: 20,
      });
      setOrganisations(result.items);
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

  const openCreate = () => {
    setEditing(null);
    setValues(emptyOrganisationForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (organisation: Organisation) => {
    setEditing(organisation);
    setValues(organisationToForm(organisation));
    setFormError(null);
    setFormOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/organisations/${editing.id}`, {
          name: values.name,
          contactName: values.contactName,
          contactEmail: values.contactEmail,
          contactPhone: values.contactPhone,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2 || undefined,
          city: values.city,
          region: values.region || undefined,
          postcode: values.postcode,
          country: values.country,
          isActive: values.isActive,
        });
        toast.success('Centre or shelter updated');
      } else {
        await api.post('/organisations', {
          name: values.name,
          type: values.type,
          contactName: values.contactName,
          contactEmail: values.contactEmail,
          contactPhone: values.contactPhone,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2 || undefined,
          city: values.city,
          region: values.region || undefined,
          postcode: values.postcode,
          country: values.country,
        });
        toast.success('Centre or shelter added');
      }
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (organisation: Organisation) => {
    setBusyId(organisation.id);
    setError(null);
    try {
      await api.patch(`/organisations/${organisation.id}`, { isActive: !organisation.isActive });
      toast.success(organisation.isActive ? 'Centre or shelter paused' : 'Centre or shelter restored');
      await load();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not update this place', message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Centres and shelters"
        title="Centres and shelters"
        description="Manage the places that give and receive supplies."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} loading={loading}>
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="accent" size="sm" onClick={openCreate}>
              <Plus size={14} aria-hidden="true" />
              Add a centre or shelter
            </Button>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      {formOpen ? (
        <section className="border-t border-line pt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-sans text-title-sm font-semibold leading-tight text-ink">
                {editing ? `Edit ${editing.name}` : 'Add a centre or shelter'}
              </h2>
              <p className="mt-1 text-meta text-muted">
                {editing
                  ? 'Changes are visible across the network immediately.'
                  : 'Create a profile, then connect people to it.'}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
              Close
            </Button>
          </div>
          <form onSubmit={submit} className="mt-4 space-y-4">
            {formError ? <Alert>{formError}</Alert> : null}
            <OrganisationFields
              values={values}
              onChange={setValues}
              includeType={!editing}
              includeStatus={Boolean(editing)}
              idPrefix={editing ? 'edit-org' : 'new-org'}
            />
            <div className="flex items-center gap-2">
              <Button type="submit" loading={saving}>
                {editing ? 'Save changes' : 'Add this place'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="border-t border-line">
        <div className="flex flex-wrap items-end gap-3 py-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="org-search" className="sr-only">Search centres and shelters</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
              <Input
                id="org-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search name, contact or place"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="org-type" className="sr-only">Filter by type</label>
            <Select
              id="org-type"
              value={filters.type}
              onChange={(event) =>
                setFilters((current) => ({ ...current, type: event.target.value as OrganisationType | '', page: 1 }))
              }
            >
              <option value="">All places</option>
              <option value="COLLECTION_CENTRE">Collection centres</option>
              <option value="SHELTER">Shelters</option>
            </Select>
          </div>
          <div>
            <label htmlFor="org-status" className="sr-only">Filter by status</label>
            <Select
              id="org-status"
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
            {pagination.total} place{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        {loading ? (
          <div className="py-4"><SkeletonRows rows={5} /></div>
        ) : organisations.length === 0 ? (
          <div>
            <EmptyState
              title="No places found"
              description="Adjust the filters or add a new centre or shelter."
              action={<Button variant="accent" size="sm" onClick={openCreate}><Plus size={14} aria-hidden="true" />Add a centre or shelter</Button>}
            />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {organisations.map((organisation) => (
                <li
                  key={organisation.id}
                  className={organisation.isActive ? 'py-4' : 'py-4 opacity-70'}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-meta font-medium text-ink">{organisation.name}</p>
                      <p className="mt-0.5 text-label text-subtle">
                        {organisation.type === 'SHELTER' ? 'Shelter' : 'Collection centre'} ·{' '}
                        {organisation.city}
                      </p>
                    </div>
                    <Badge tone={organisation.isActive ? 'fulfilled' : 'cancelled'}>
                      {organisation.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-label text-muted">
                    {organisation.contactName} · {organisation.contactPhone}
                  </p>
                  <p className="mt-1 text-label text-subtle">
                    {formatNumber(organisation._count?.users ?? 0)} people ·{' '}
                    {formatNumber(organisation._count?.inventoryItems ?? 0)} supplies
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openEdit(organisation)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={busyId === organisation.id}
                      onClick={() => toggleActive(organisation)}
                    >
                      {organisation.isActive ? 'Pause' : 'Restore'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[50rem] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className="table-heading">Centre or shelter</th>
                  <th scope="col" className="table-heading">Kind</th>
                  <th scope="col" className="table-heading">Contact</th>
                  <th scope="col" className="table-heading text-right">People</th>
                  <th scope="col" className="table-heading text-right">Supplies</th>
                  <th scope="col" className="table-heading">Status</th>
                  <th scope="col" className="table-heading text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {organisations.map((organisation) => (
                  <tr key={organisation.id} className={organisation.isActive ? 'border-b border-line last:border-0 hover:bg-paper/70' : 'border-b border-line bg-paper/40 last:border-0'}>
                    <td className="table-cell">
                      <span className="block font-medium">{organisation.name}</span>
                      <span className="block text-micro text-subtle">
                        {organisation.city} · {organisation.postcode}
                      </span>
                    </td>
                    <td className="table-cell">
                      <Badge tone="neutral">
                        {organisation.type === 'SHELTER' ? 'Shelter' : 'Collection centre'}
                      </Badge>
                    </td>
                    <td className="table-cell">
                      <span className="block text-meta">{organisation.contactName}</span>
                      <span className="block text-micro text-subtle">{organisation.contactEmail}</span>
                    </td>
                    <td className="table-cell data-number text-right">
                      {formatNumber(organisation._count?.users ?? 0)}
                    </td>
                    <td className="table-cell data-number text-right">
                      {formatNumber(organisation._count?.inventoryItems ?? 0)}
                    </td>
                    <td className="table-cell">
                      <div className="flex flex-col gap-1">
                        <Badge tone={organisation.isActive ? 'fulfilled' : 'cancelled'}>
                          {organisation.isActive ? 'Active' : 'Paused'}
                        </Badge>
                        <span className="text-label text-subtle">
                          Since {formatDate(organisation.createdAt)}
                        </span>
                      </div>
                    </td>
                    <td className="table-cell">
                      <div className="flex justify-end gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(organisation)}>
                          <Pencil size={13} aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant={organisation.isActive ? 'ghost' : 'secondary'}
                          size="sm"
                          loading={busyId === organisation.id}
                          onClick={() => toggleActive(organisation)}
                        >
                          {organisation.isActive ? 'Pause' : 'Restore'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {organisations.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="places"
          />
        ) : null}
      </section>
    </div>
  );
}
