'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { Building2, ImagePlus, RefreshCw, Save } from 'lucide-react';
import type { Organisation } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import { useToast } from '@/components/toast';
import {
  Alert,
  Badge,
  Button,
  PageHeader,
  SkeletonRows,
} from '@/components/ui';
import { initials } from '@/lib/format';
import {
  OrganisationFields,
  OrganisationFormValues,
  organisationToForm,
} from './organisation-form';

export function OrganisationProfile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [values, setValues] = useState<OrganisationFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user?.organisationId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.get<Organisation>(`/organisations/${user.organisationId}`);
      setOrganisation(result);
      setValues(organisationToForm(result));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [user?.organisationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!organisation || !values) return;
    setFormError(null);
    setSaving(true);
    try {
      const updated = await api.patch<Organisation>(`/organisations/${organisation.id}`, {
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
      });
      setOrganisation(updated);
      setValues(organisationToForm(updated));
      toast.success('Details updated', 'Your organisation details are now up to date.');
      await refreshUser();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !organisation) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFormError('Choose a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('The logo must be 2 MB or smaller.');
      return;
    }
    setUploading(true);
    setFormError(null);
    try {
      const updated = await api.upload<Organisation>(`/organisations/${organisation.id}/logo`, file);
      setOrganisation(updated);
      toast.success('Logo updated');
      await refreshUser();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Your organisation" />
        <section className="border-t border-line py-4">
          <SkeletonRows rows={5} />
        </section>
      </div>
    );
  }

  if (!user?.organisationId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Your organisation" />
        <Alert tone="info">
          Your account is not linked to an organisation yet. Ask an administrator to connect it.
        </Alert>
      </div>
    );
  }

  if (error || !organisation || !values) {
    return (
      <div className="space-y-4">
        <PageHeader title="Your organisation" />
        <Alert>{error ?? "We couldn't find this organisation."}</Alert>
        <Button variant="secondary" onClick={load}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={organisation.type === 'SHELTER' ? 'Shelter or community group' : 'Collection centre'}
        title="Your organisation"
        description="These details help volunteers find the right door."
        actions={<Badge tone={organisation.isActive ? 'fulfilled' : 'cancelled'}>{organisation.isActive ? 'Active' : 'Paused'}</Badge>}
      />

      {error ? <Alert>{error}</Alert> : null}

      <section className="border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-control border border-line bg-surface text-lg font-semibold text-forest-700">
            {organisation.logoUrl ? (
              <Image
                src={organisation.logoUrl}
                alt={`${organisation.name} logo`}
                width={64}
                height={64}
                unoptimized
                className="h-16 w-16 object-cover"
              />
            ) : (
              <span aria-hidden="true">{initials(organisation.name)}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-sans text-title-sm font-semibold leading-tight text-ink">{organisation.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-label text-muted">
              <Building2 size={12} aria-hidden="true" />
              {organisation.addressLine1}, {organisation.city} · {organisation.postcode}
            </p>
          </div>
          <div>
            <input
              id="organisation-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="peer sr-only"
              onChange={uploadLogo}
              disabled={uploading}
            />
            <label
              htmlFor="organisation-logo"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-line bg-surface px-3 text-meta font-bold text-forest-700 transition-colors hover:border-forest-600 hover:bg-forest-50 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-vermilion-500"
            >
              {uploading ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              ) : (
                <ImagePlus size={13} aria-hidden="true" />
              )}
              {uploading ? 'Uploading…' : 'Change logo'}
            </label>
            <p className="mt-1 text-label text-subtle">PNG, JPEG or WebP, up to 2 MB</p>
          </div>
        </div>
      </section>

      <section className="border-t border-line pt-4">
        <form onSubmit={save} className="space-y-5">
          {formError ? <Alert>{formError}</Alert> : null}
          <OrganisationFields
            values={values}
            onChange={setValues}
            idPrefix="profile"
          />
          <div className="flex items-center gap-2 border-t border-line pt-4">
            <Button type="submit" loading={saving}>
              <Save size={14} aria-hidden="true" />
              Save changes
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setValues(organisationToForm(organisation))}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
