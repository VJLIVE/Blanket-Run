'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { AuthUser, Organisation, OrganisationType, Role } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
  SkeletonRows,
} from '@/components/ui';
import { formatDate, roleLabel } from '@/lib/format';

interface UserRow extends AuthUser {
  createdAt: string;
  updatedAt: string;
  organisation: { id: string; name: string; type: OrganisationType; city: string } | null;
}

interface UserFormState {
  fullName: string;
  phone: string;
  role: Role;
  organisationId: string;
  isActive: boolean;
}

const ROLES: Role[] = ['ADMIN', 'COLLECTION_CENTRE', 'SHELTER', 'VOLUNTEER'];

export function UsersManager() {
  const toast = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [organisationsError, setOrganisationsError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ search: '', role: '', isActive: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [selected, setSelected] = useState<UserRow | null>(null);
  const [form, setForm] = useState<UserFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchInput, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const loadOrganisations = useCallback(async () => {
    setOrganisationsError(null);
    try {
      const result = await api.getPage<Organisation>('/organisations', { limit: 100, page: 1 });
      setOrganisations(result.items);
    } catch (caught) {
      setOrganisationsError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    void loadOrganisations();
  }, [loadOrganisations]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getPage<UserRow>('/users', {
        search: filters.search || undefined,
        role: filters.role || undefined,
        isActive: filters.isActive === '' ? undefined : filters.isActive,
        page: filters.page,
        limit: 20,
      });
      setUsers(result.items);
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

  const openUser = (user: UserRow) => {
    setSelected(user);
    setForm({
      fullName: user.fullName,
      phone: user.phone ?? '',
      role: user.role,
      organisationId: user.organisationId ?? '',
      isActive: user.isActive,
    });
    setFormError(null);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !form) return;
    if ((form.role === 'COLLECTION_CENTRE' || form.role === 'SHELTER') && !form.organisationId) {
      setFormError('Choose a centre or shelter for this role.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.patch(`/users/${selected.id}`, {
        fullName: form.fullName,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        role: form.role,
        isActive: form.isActive,
        ...(form.role === 'COLLECTION_CENTRE' || form.role === 'SHELTER'
          ? { organisationId: form.organisationId }
          : {}),
      });
      toast.success('Person updated', `${form.fullName} has been saved.`);
      setSelected(null);
      setForm(null);
      await load();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const roleOrganisations = organisations.filter((organisation) =>
    form?.role === 'SHELTER'
      ? organisation.type === 'SHELTER'
      : organisation.type === 'COLLECTION_CENTRE',
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="People"
        description="Manage who can use Blanket Run and what each person can do."
        actions={
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {organisationsError ? (
        <Alert>
          Could not load centres and shelters: {organisationsError}{' '}
          <button
            type="button"
            onClick={loadOrganisations}
            className="ml-1 font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </Alert>
      ) : null}

      {selected && form ? (
        <section className="border-t border-line pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={selected.fullName} />
              <div>
                <h2 className="font-sans text-title-sm font-semibold leading-tight text-ink">
                  Edit {selected.fullName}
                </h2>
                <p className="text-meta text-subtle">{selected.email}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelected(null);
                setForm(null);
              }}
            >
              Close
            </Button>
          </div>
          <form onSubmit={save} className="mt-4 space-y-4">
            {formError ? <Alert>{formError}</Alert> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="user-full-name" required>
                <Input
                  id="user-full-name"
                  value={form.fullName}
                  onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                  required
                />
              </Field>
              <Field label="Phone" htmlFor="user-phone">
                <Input
                  id="user-phone"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </Field>
              <Field label="Role" htmlFor="user-role" required>
                <Select
                  id="user-role"
                  value={form.role}
                  onChange={(event) =>
                    setForm({ ...form, role: event.target.value as Role, organisationId: '' })
                  }
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </Select>
              </Field>
              {form.role === 'COLLECTION_CENTRE' || form.role === 'SHELTER' ? (
                <Field label="Centre or shelter" htmlFor="user-organisation" required>
                  <Select
                    id="user-organisation"
                    value={form.organisationId}
                    onChange={(event) => setForm({ ...form, organisationId: event.target.value })}
                    required
                  >
                    <option value="">Choose a centre or shelter</option>
                    {roleOrganisations.map((organisation) => (
                      <option key={organisation.id} value={organisation.id}>
                        {organisation.name} · {organisation.city}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <label className="flex items-center gap-2 text-meta text-ink sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                  className="h-4 w-4 accent-vermilion-500"
                />
                This person can sign in
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
              <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="border-t border-line">
        <div className="flex flex-wrap items-end gap-3 py-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="users-search" className="sr-only">Search people</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
              <Input
                id="users-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search name, email or organisation"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="users-role" className="sr-only">Filter by role</label>
            <Select
              id="users-role"
              value={filters.role}
              onChange={(event) =>
                setFilters((current) => ({ ...current, role: event.target.value, page: 1 }))
              }
            >
              <option value="">All roles</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="users-status" className="sr-only">Filter by status</label>
            <Select
              id="users-status"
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
            {pagination.total} person{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        {loading ? (
          <div className="py-4"><SkeletonRows rows={6} /></div>
        ) : users.length === 0 ? (
          <div>
            <EmptyState
              title="No people match these filters"
              description="Try a different role or clear the search."
            />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {users.map((user) => (
                <li key={user.id} className={user.isActive ? 'py-4' : 'py-4 opacity-70'}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={user.fullName} />
                      <div className="min-w-0">
                        <p className="text-meta font-medium text-ink">{user.fullName}</p>
                        <p className="mt-0.5 truncate text-label text-subtle">{user.email}</p>
                      </div>
                    </div>
                    <Badge tone={user.isActive ? 'fulfilled' : 'cancelled'}>
                      {user.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-label text-muted">
                    {roleLabel(user.role)}
                    {user.organisation ? ` · ${user.organisation.name}` : ' · Not linked'}
                  </p>
                  <div className="mt-3">
                    <Button variant="secondary" size="sm" onClick={() => openUser(user)}>
                      Edit
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[46rem] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className="table-heading">Person</th>
                  <th scope="col" className="table-heading">Role</th>
                  <th scope="col" className="table-heading">Centre or shelter</th>
                  <th scope="col" className="table-heading">Status</th>
                  <th scope="col" className="table-heading">Joined</th>
                  <th scope="col" className="table-heading text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className={user.isActive ? 'border-b border-line last:border-0 hover:bg-paper/70' : 'border-b border-line bg-paper/40 last:border-0'}>
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={user.fullName} />
                        <div>
                          <p className="text-meta font-medium text-ink">{user.fullName}</p>
                          <p className="mt-0.5 text-micro text-subtle">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <Badge tone={user.role === 'ADMIN' ? 'allocated' : 'neutral'}>{roleLabel(user.role)}</Badge>
                    </td>
                    <td className="table-cell text-muted">
                      {user.organisation ? (
                        <span>
                          {user.organisation.name}
                          <span className="block text-micro text-subtle">{user.organisation.city}</span>
                        </span>
                      ) : (
                        'Not linked'
                      )}
                    </td>
                    <td className="table-cell">
                      <Badge tone={user.isActive ? 'fulfilled' : 'cancelled'}>
                        {user.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </td>
                    <td className="table-cell text-micro text-subtle">{formatDate(user.createdAt)}</td>
                    <td className="table-cell text-right">
                      <Button variant="secondary" size="sm" onClick={() => openUser(user)}>
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {users.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            label="people"
          />
        ) : null}
      </section>
    </div>
  );
}
