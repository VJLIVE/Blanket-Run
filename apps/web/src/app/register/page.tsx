'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ArrowRight, Building2, HandHeart, MapPin, PackageCheck, Truck, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { Wordmark } from '@/components/brand';
import { Alert, Button, Field, FullPageLoader, Input, PasswordInput } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import clsx from 'clsx';

type SelfRole = 'COLLECTION_CENTRE' | 'SHELTER' | 'VOLUNTEER';

type FormState = {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  organisationName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postcode: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const roleOptions: Array<{
  value: SelfRole;
  label: string;
  action: string;
  description: string;
  who: string;
  after: string;
  icon: LucideIcon;
}> = [
  {
    value: 'SHELTER',
    label: 'Shelter or community group',
    action: 'I need supplies',
    description: 'Ask for blankets, coats and other winter essentials for the people you support.',
    who: 'For local shelters, refuges and community groups.',
    after: 'Tell us about your organisation and where supplies should go.',
    icon: HandHeart,
  },
  {
    value: 'COLLECTION_CENTRE',
    label: 'Collection centre',
    action: 'I have supplies',
    description: 'Share donated supplies with local shelters and keep track of what is promised.',
    who: 'For donation points, collection centres and community hubs.',
    after: 'Add your centre details and start making supplies available.',
    icon: PackageCheck,
  },
  {
    value: 'VOLUNTEER',
    label: 'Volunteer',
    action: 'I want to volunteer',
    description: 'Collect a confirmed run from a local centre and take it to a shelter.',
    who: 'For people who can collect and deliver in their local area.',
    after: 'Just your contact details. No organisation required.',
    icon: Truck,
  },
];

const roleFromQuery = (value: string | null): SelfRole | null => {
  if (value === 'shelter') return 'SHELTER';
  if (value === 'collection-centre' || value === 'centre') return 'COLLECTION_CENTRE';
  if (value === 'volunteer') return 'VOLUNTEER';
  return null;
};

const roleDetails = (role: SelfRole) => roleOptions.find((option) => option.value === role)!;

const emptyForm: FormState = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  organisationName: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  region: '',
  postcode: '',
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<FullPageLoader label="Opening registration" />}>
      <RegisterFlow />
    </Suspense>
  );
}

function RegisterFlow() {
  const { register, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = roleFromQuery(searchParams.get('role'));
  const [role, setRole] = useState<SelfRole | null>(initialRole);
  const [step, setStep] = useState<1 | 2>(initialRole ? 2 : 1);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const update = (field: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    if (fieldErrors[field]) {
      setFieldErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const continueToDetails = () => {
    if (!role) {
      setError('Choose how you would like to help.');
      return;
    }
    setError(null);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const validateDetails = (): boolean => {
    const next: FieldErrors = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (!form.email.trim()) {
      next.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (form.password.length < 8) {
      next.password = 'Use at least 8 characters.';
    } else if (!/^(?=.*[A-Za-z])(?=.*\d).+$/.test(form.password)) {
      next.password = 'Include at least one letter and one number.';
    } else if (form.password.length > 72) {
      next.password = 'Use 72 characters or fewer.';
    }
    if (form.phone && !/^[+()\-\s\d]{5,30}$/.test(form.phone)) {
      next.phone = 'Enter a valid phone number.';
    }

    if (role !== 'VOLUNTEER') {
      if (form.organisationName.trim().length < 2) {
        next.organisationName =
          role === 'SHELTER' ? 'Enter your shelter or group name.' : 'Enter your centre name.';
      }
      if (form.contactName.trim().length < 2) next.contactName = 'Enter a main contact.';
      if (!form.contactEmail.trim()) {
        next.contactEmail = 'Enter a contact email.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) {
        next.contactEmail = 'Enter a valid contact email.';
      }
      if (!form.contactPhone.trim()) {
        next.contactPhone = 'Enter a contact phone number.';
      } else if (!/^[+()\-\s\d]{5,30}$/.test(form.contactPhone)) {
        next.contactPhone = 'Enter a valid phone number.';
      }
      if (form.addressLine1.trim().length < 2) next.addressLine1 = 'Enter the first line of the address.';
      if (form.city.trim().length < 2) next.city = 'Enter a city or town.';
      if (form.postcode.trim().length < 2 || form.postcode.trim().length > 16) {
        next.postcode = 'Enter a valid postcode.';
      }
    }

    setFieldErrors(next);
    if (Object.keys(next).length > 0) {
      setError('Check the highlighted fields before creating your account.');
      return false;
    }
    return true;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!role) {
      setStep(1);
      return;
    }
    setError(null);
    if (!validateDetails()) return;

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      };
      if (role !== 'VOLUNTEER') {
        Object.assign(payload, {
          organisationName: form.organisationName.trim(),
          contactName: form.contactName.trim(),
          contactEmail: form.contactEmail.trim(),
          contactPhone: form.contactPhone.trim(),
          addressLine1: form.addressLine1.trim(),
          ...(form.addressLine2.trim() ? { addressLine2: form.addressLine2.trim() } : {}),
          city: form.city.trim(),
          ...(form.region.trim() ? { region: form.region.trim() } : {}),
          postcode: form.postcode.trim(),
        });
      }
      await register(payload);
      router.replace('/dashboard');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
          <p className="text-meta text-muted">
            <span className="hidden sm:inline">Already have an account? </span>
            <Link
              href="/login"
              className="font-bold text-forest-700 underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-forest-600"
            >
              Sign in
            </Link>
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="surface-panel p-4 sm:p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="label-caps">Join Blanket Run</p>
              <p className="mt-1 text-meta text-muted">
                {step === 1 ? 'First, choose your role.' : 'Next, add your account details.'}
              </p>
            </div>
            <ol aria-label="Registration progress" className="flex items-center gap-2">
              <li
                aria-current={step === 1 ? 'step' : undefined}
                className={`rounded-full px-3 py-1.5 text-label font-bold ${
                  step === 1 ? 'bg-forest-700 text-white' : 'bg-forest-50 text-forest-700'
                }`}
              >
                1. Your role
              </li>
              <li
                aria-current={step === 2 ? 'step' : undefined}
                className={`rounded-full px-3 py-1.5 text-label font-bold ${
                  step === 2 ? 'bg-forest-700 text-white' : 'bg-paper text-muted'
                }`}
              >
                2. Your details
              </li>
            </ol>
          </div>

        {step === 1 ? (
          <section className="mt-7 grid gap-7 lg:grid-cols-12 lg:gap-10" aria-labelledby="role-heading">
            <div className="lg:col-span-5">
              <h1
                id="role-heading"
                className="max-w-[15ch] text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-forest-700 sm:text-display-4xl"
              >
                How will you take part?
              </h1>
              <p className="mt-4 max-w-[42ch] text-body leading-6 text-muted">
                Choose your place in the network. We will only ask for the details that fit.
              </p>
              <p className="mt-5 max-w-[38ch] rounded-control border-l-4 border-vermilion-500 bg-paper p-3 text-meta leading-5 text-muted">
                Already part of a local team? Ask them for the account they set up for you.
              </p>
            </div>

            <div className="lg:col-span-7">
              {error ? <Alert className="mb-5">{error}</Alert> : null}
              <fieldset>
                <legend className="sr-only">Choose how you would like to help</legend>
                <div className="grid gap-3">
                  {roleOptions.map((option) => {
                    const selected = role === option.value;
                    const Icon = option.icon;
                    return (
                      <label
                        key={option.value}
                        className={clsx(
                          'group relative block cursor-pointer rounded-surface border p-4 shadow-card transition-colors focus-within:ring-2 focus-within:ring-vermilion-500 sm:p-5',
                          selected
                            ? 'border-forest-600 bg-forest-50'
                            : 'border-line bg-surface hover:border-forest-600',
                        )}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={option.value}
                          checked={selected}
                          onChange={() => {
                            setRole(option.value);
                            setError(null);
                          }}
                          className="peer sr-only"
                        />
                        <span className="flex gap-3 sm:gap-4">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-forest-700">
                            <Icon size={20} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-start justify-between gap-2">
                              <span>
                                <span className="block text-base font-bold text-ink">{option.label}</span>
                                <span className="mt-0.5 block text-label font-bold text-forest-700">
                                  {option.action}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={clsx(
                                  'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                                  selected
                                    ? 'border-forest-700 bg-forest-700 text-white'
                                    : 'border-control bg-surface text-transparent',
                                )}
                              >
                                <span className="h-2 w-2 rounded-full bg-current" />
                              </span>
                            </span>
                            <span className="mt-2 block max-w-[48ch] text-body leading-6 text-muted">
                              {option.description}
                            </span>
                            <span className="mt-2 block text-meta leading-5 text-muted">
                              {option.who} {option.after}
                            </span>
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button type="button" variant="accent" size="lg" onClick={continueToDetails}>
                  Continue
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
                <Link href="/" className="text-meta font-medium text-muted hover:text-ink">
                  Back to home
                </Link>
              </div>
            </div>
          </section>
        ) : role ? (
          <section className="mt-7" aria-labelledby="details-heading">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-vermilion-50 px-3 py-1 text-label font-bold text-vermilion-700">
                    {roleDetails(role).action}
                  </span>
                  <span className="h-3 w-px bg-line" aria-hidden="true" />
                  <span className="text-meta text-muted">{roleDetails(role).label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setError(null);
                      setFieldErrors({});
                    }}
                    className="min-h-10 rounded-control px-2 text-meta font-bold text-forest-700 underline underline-offset-4 hover:text-forest-600"
                  >
                    Change
                  </button>
                </div>
                <h1
                  id="details-heading"
                  className="mt-3 max-w-[18ch] text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-forest-700 sm:text-display-4xl"
                >
                  {role === 'VOLUNTEER'
                    ? 'Join as a volunteer'
                    : `Join as a ${role === 'SHELTER' ? 'shelter' : 'collection centre'}`}
                  <span className="text-vermilion-600">.</span>
                </h1>
                <p className="mt-4 max-w-[44ch] text-body leading-6 text-muted">
                  Tell us who you are. You can change these details later from your workspace.
                </p>
              </div>
              <div className="rounded-control bg-forest-50 p-4 lg:col-span-4">
                <p className="mt-3 text-meta leading-5 text-muted">
                  {role === 'VOLUNTEER'
                    ? 'One short step before you can see available runs.'
                    : 'Your organisation details help local teams coordinate with you.'}
                </p>
              </div>
            </div>

            <form onSubmit={submit} className="mt-7 border-t border-line pt-6" noValidate>
              {error ? <Alert className="mb-6">{error}</Alert> : null}

              <section aria-labelledby="personal-heading">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                    <UserRound size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id="personal-heading" className="text-[15px] font-semibold text-ink">
                      Your details
                    </h2>
                    <p className="mt-1 text-meta text-muted">How your team will know it is you.</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  <Field label="Your name" htmlFor="fullName" required error={fieldErrors.fullName}>
                    <Input
                      id="fullName"
                      value={form.fullName}
                      onChange={update('fullName')}
                      autoComplete="name"
                      required
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? 'fullName-error' : undefined}
                    />
                  </Field>
                  <Field label="Email address" htmlFor="email" required error={fieldErrors.email}>
                    <Input
                      id="email"
                      type="email"
                      value={form.email}
                      onChange={update('email')}
                      autoComplete="email"
                      spellCheck={false}
                      required
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    />
                  </Field>
                  <Field
                    label="Create a password"
                    htmlFor="password"
                    required
                    hint="At least 8 characters, including a letter and a number."
                    error={fieldErrors.password}
                  >
                    <PasswordInput
                      id="password"
                      value={form.password}
                      onChange={update('password')}
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      required
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'password-error' : 'password-hint'}
                    />
                  </Field>
                  <Field
                    label="Phone number (optional)"
                    htmlFor="phone"
                    error={fieldErrors.phone}
                    hint="Only used to coordinate a handover."
                  >
                    <Input
                      id="phone"
                      type="tel"
                      value={form.phone}
                      onChange={update('phone')}
                      autoComplete="tel"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'phone-error' : 'phone-hint'}
                    />
                  </Field>
                </div>
              </section>

              {role !== 'VOLUNTEER' ? (
                <section className="mt-7 border-t border-line pt-6" aria-labelledby="organisation-heading">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                      {role === 'SHELTER' ? (
                        <Building2 size={18} aria-hidden="true" />
                      ) : (
                        <MapPin size={18} aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <h2 id="organisation-heading" className="text-[15px] font-semibold text-ink">
                        {role === 'SHELTER' ? 'About your shelter' : 'About your collection centre'}
                      </h2>
                      <p className="mt-1 max-w-[48ch] text-meta leading-5 text-muted">
                        This helps volunteers and other organisations find you.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <Field
                      label={role === 'SHELTER' ? 'Shelter or group name' : 'Collection centre name'}
                      htmlFor="organisationName"
                      required
                      error={fieldErrors.organisationName}
                      className="sm:col-span-2"
                    >
                      <Input
                        id="organisationName"
                        value={form.organisationName}
                        onChange={update('organisationName')}
                        autoComplete="organization"
                        required
                        aria-invalid={Boolean(fieldErrors.organisationName)}
                        aria-describedby={
                          fieldErrors.organisationName ? 'organisationName-error' : undefined
                        }
                      />
                    </Field>
                    <Field label="Main contact" htmlFor="contactName" required error={fieldErrors.contactName}>
                      <Input
                        id="contactName"
                        value={form.contactName}
                        onChange={update('contactName')}
                        autoComplete="name"
                        required
                        aria-invalid={Boolean(fieldErrors.contactName)}
                        aria-describedby={fieldErrors.contactName ? 'contactName-error' : undefined}
                      />
                    </Field>
                    <Field label="Contact email" htmlFor="contactEmail" required error={fieldErrors.contactEmail}>
                      <Input
                        id="contactEmail"
                        type="email"
                        value={form.contactEmail}
                        onChange={update('contactEmail')}
                        autoComplete="email"
                        spellCheck={false}
                        required
                        aria-invalid={Boolean(fieldErrors.contactEmail)}
                        aria-describedby={fieldErrors.contactEmail ? 'contactEmail-error' : undefined}
                      />
                    </Field>
                    <Field label="Contact phone" htmlFor="contactPhone" required error={fieldErrors.contactPhone}>
                      <Input
                        id="contactPhone"
                        type="tel"
                        value={form.contactPhone}
                        onChange={update('contactPhone')}
                        autoComplete="tel"
                        required
                        aria-invalid={Boolean(fieldErrors.contactPhone)}
                        aria-describedby={fieldErrors.contactPhone ? 'contactPhone-error' : undefined}
                      />
                    </Field>
                    <Field label="Address" htmlFor="addressLine1" required error={fieldErrors.addressLine1}>
                      <Input
                        id="addressLine1"
                        value={form.addressLine1}
                        onChange={update('addressLine1')}
                        autoComplete="address-line1"
                        required
                        aria-invalid={Boolean(fieldErrors.addressLine1)}
                        aria-describedby={fieldErrors.addressLine1 ? 'addressLine1-error' : undefined}
                      />
                    </Field>
                    <Field label="Address line 2 (optional)" htmlFor="addressLine2">
                      <Input
                        id="addressLine2"
                        value={form.addressLine2}
                        onChange={update('addressLine2')}
                        autoComplete="address-line2"
                      />
                    </Field>
                    <Field label="City or town" htmlFor="city" required error={fieldErrors.city}>
                      <Input
                        id="city"
                        value={form.city}
                        onChange={update('city')}
                        autoComplete="address-level2"
                        required
                        aria-invalid={Boolean(fieldErrors.city)}
                        aria-describedby={fieldErrors.city ? 'city-error' : undefined}
                      />
                    </Field>
                    <Field label="County or region (optional)" htmlFor="region">
                      <Input
                        id="region"
                        value={form.region}
                        onChange={update('region')}
                        autoComplete="address-level1"
                      />
                    </Field>
                    <Field label="Postcode" htmlFor="postcode" required error={fieldErrors.postcode}>
                      <Input
                        id="postcode"
                        value={form.postcode}
                        onChange={update('postcode')}
                        autoComplete="postal-code"
                        required
                        aria-invalid={Boolean(fieldErrors.postcode)}
                        aria-describedby={fieldErrors.postcode ? 'postcode-error' : undefined}
                      />
                    </Field>
                  </div>
                </section>
              ) : (
                <p className="mt-8 max-w-[52ch] border-l-2 border-line pl-4 text-body leading-6 text-muted">
                  No organisation details are needed. Once you join, you will see confirmed runs
                  that are ready for a volunteer.
                </p>
              )}

              <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError(null);
                    setFieldErrors({});
                  }}
                  className="text-meta font-medium text-muted hover:text-ink"
                >
                  Back to role
                </button>
                <Button type="submit" variant="accent" size="lg" loading={submitting}>
                  Create my account
                </Button>
              </div>
            </form>
          </section>
        ) : null}
        </div>
      </main>
    </div>
  );
}
