'use client';

import type { Organisation, OrganisationType } from '@/lib/types';
import { Field, Input, Select } from '@/components/ui';

export interface OrganisationFormValues {
  name: string;
  type: OrganisationType;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postcode: string;
  country: string;
  isActive: boolean;
}

export function emptyOrganisationForm(type: OrganisationType = 'COLLECTION_CENTRE'): OrganisationFormValues {
  return {
    name: '',
    type,
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    region: '',
    postcode: '',
    country: 'United Kingdom',
    isActive: true,
  };
}

export function organisationToForm(organisation: Organisation): OrganisationFormValues {
  return {
    name: organisation.name,
    type: organisation.type,
    contactName: organisation.contactName,
    contactEmail: organisation.contactEmail,
    contactPhone: organisation.contactPhone,
    addressLine1: organisation.addressLine1,
    addressLine2: organisation.addressLine2 ?? '',
    city: organisation.city,
    region: organisation.region ?? '',
    postcode: organisation.postcode,
    country: organisation.country,
    isActive: organisation.isActive,
  };
}

export function OrganisationFields({
  values,
  onChange,
  includeType = false,
  includeStatus = false,
  idPrefix = 'organisation',
}: {
  values: OrganisationFormValues;
  onChange: (values: OrganisationFormValues) => void;
  includeType?: boolean;
  includeStatus?: boolean;
  idPrefix?: string;
}) {
  const update =
    <K extends keyof OrganisationFormValues>(field: K) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value =
        field === 'isActive' ? (event.target as HTMLInputElement).checked : event.target.value;
      onChange({ ...values, [field]: value });
    };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Centre or shelter name" htmlFor={`${idPrefix}-name`} required className="sm:col-span-2">
        <Input id={`${idPrefix}-name`} value={values.name} onChange={update('name')} required />
      </Field>
      {includeType ? (
        <Field label="What kind of place is this?" htmlFor={`${idPrefix}-type`} required>
          <Select
            id={`${idPrefix}-type`}
            value={values.type}
            onChange={(event) =>
              onChange({ ...values, type: event.target.value as OrganisationType })
            }
          >
            <option value="COLLECTION_CENTRE">Collection centre</option>
            <option value="SHELTER">Shelter or community group</option>
          </Select>
        </Field>
      ) : null}
      <Field label="Main contact" htmlFor={`${idPrefix}-contact-name`} required>
        <Input
          id={`${idPrefix}-contact-name`}
          value={values.contactName}
          onChange={update('contactName')}
          required
        />
      </Field>
      <Field label="Contact email" htmlFor={`${idPrefix}-contact-email`} required>
        <Input
          id={`${idPrefix}-contact-email`}
          type="email"
          value={values.contactEmail}
          onChange={update('contactEmail')}
          required
        />
      </Field>
      <Field label="Contact phone" htmlFor={`${idPrefix}-contact-phone`} required>
        <Input
          id={`${idPrefix}-contact-phone`}
          value={values.contactPhone}
          onChange={update('contactPhone')}
          required
        />
      </Field>
      <Field label="Address line 1" htmlFor={`${idPrefix}-address1`} required>
        <Input
          id={`${idPrefix}-address1`}
          value={values.addressLine1}
          onChange={update('addressLine1')}
          required
        />
      </Field>
      <Field label="Address line 2" htmlFor={`${idPrefix}-address2`}>
        <Input id={`${idPrefix}-address2`} value={values.addressLine2} onChange={update('addressLine2')} />
      </Field>
      <Field label="City" htmlFor={`${idPrefix}-city`} required>
        <Input id={`${idPrefix}-city`} value={values.city} onChange={update('city')} required />
      </Field>
      <Field label="Region" htmlFor={`${idPrefix}-region`}>
        <Input id={`${idPrefix}-region`} value={values.region} onChange={update('region')} />
      </Field>
      <Field label="Postcode" htmlFor={`${idPrefix}-postcode`} required>
        <Input id={`${idPrefix}-postcode`} value={values.postcode} onChange={update('postcode')} required />
      </Field>
      <Field label="Country" htmlFor={`${idPrefix}-country`}>
        <Input id={`${idPrefix}-country`} value={values.country} onChange={update('country')} />
      </Field>
      {includeStatus ? (
        <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={update('isActive')}
            className="h-4 w-4 accent-vermilion-500"
          />
          Organisation is active and can receive new work
        </label>
      ) : null}
    </div>
  );
}
