'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-context';
import { Wordmark } from '@/components/brand';
import { Alert, Button, Field, FullPageLoader, Input } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import clsx from 'clsx';

type SelfRole = 'COLLECTION_CENTRE' | 'SHELTER' | 'VOLUNTEER';

const roleOptions: Array<{
  value: SelfRole;
  label: string;
  action: string;
  description: string;
}> = [
  {
    value: 'SHELTER',
    label: 'Shelter or community group',
    action: 'I need supplies',
    description: 'Ask for blankets, coats and other winter essentials for the people you support.',
  },
  {
    value: 'COLLECTION_CENTRE',
    label: 'Collection centre',
    action: 'I have supplies',
    description: 'Share donated supplies with local shelters and keep track of what is promised.',
  },
  {
    value: 'VOLUNTEER',
    label: 'Volunteer',
    action: 'I want to help deliver',
    description: 'Collect supplies from a local centre and take them to a shelter.',
  },
];

const roleFromQuery = (value: string | null): SelfRole | null => {
  if (value === 'shelter') return 'SHELTER';
  if (value === 'collection-centre' || value === 'centre') return 'COLLECTION_CENTRE';
  if (value === 'volunteer') return 'VOLUNTEER';
  return null;
};

const roleDetails = (role: SelfRole) => roleOptions.find((option) => option.value === role)!;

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
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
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
  });

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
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

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!role) {
      setStep(1);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        role,
        ...(form.phone ? { phone: form.phone } : {}),
      };
      if (role !== 'VOLUNTEER') {
        Object.assign(payload, {
          organisationName: form.organisationName,
          contactName: form.contactName,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone,
          addressLine1: form.addressLine1,
          ...(form.addressLine2 ? { addressLine2: form.addressLine2 } : {}),
          city: form.city,
          ...(form.region ? { region: form.region } : {}),
          postcode: form.postcode,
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
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
          <p className="text-meta text-muted">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-ink underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex items-center justify-between gap-4">
          <p className="text-label font-medium text-muted">Join Blanket Run</p>
          <p className="text-label text-subtle">Step {step} of 2</p>
        </div>

        {step === 1 ? (
          <section className="mt-6">
            <h1 className="max-w-[18ch] font-serif text-display-xl font-medium leading-[1.04] tracking-[-0.03em] sm:text-display-2xl">
              How would you like to help?
            </h1>
            <p className="mt-3 max-w-xl text-body leading-6 text-muted">
              Choose one. We will only ask for the details that fit.
            </p>

            {error ? <Alert className="mt-5">{error}</Alert> : null}

            <fieldset className="mt-7">
              <legend className="sr-only">Choose how you would like to help</legend>
              <div className="border-t border-line">
                {roleOptions.map((option) => {
                  const selected = role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={clsx(
                        'grid cursor-pointer grid-cols-[auto_1fr] gap-4 border-b border-line px-3 py-5 transition-colors sm:px-4',
                        selected ? 'bg-surface' : 'hover:bg-surface/60',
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
                        className="mt-1 h-4 w-4 accent-vermilion-500"
                      />
                      <span>
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="text-[15px] font-semibold text-ink">{option.label}</span>
                          <span className="text-label text-subtle">{option.action}</span>
                        </span>
                        <span className="mt-1 block text-body leading-6 text-muted">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Button type="button" variant="accent" size="lg" onClick={continueToDetails}>
                Continue
              </Button>
              <Link href="/" className="text-meta font-medium text-muted hover:text-ink">
                Back to home
              </Link>
            </div>
          </section>
        ) : role ? (
          <section className="mt-6">
            <h1 className="max-w-[18ch] font-serif text-display-xl font-medium leading-[1.04] tracking-[-0.03em] sm:text-display-2xl">
              {role === 'VOLUNTEER'
                ? 'Join as a volunteer'
                : `Join as a ${role === 'SHELTER' ? 'shelter' : 'collection centre'}`}
            </h1>
            <p className="mt-3 max-w-xl text-body leading-6 text-muted">
              Tell us who you are. You can update these details later.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 border-y border-line py-3">
              <span className="text-body text-ink">{roleDetails(role).label}</span>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError(null);
                }}
                className="text-meta font-medium text-ink underline underline-offset-4"
              >
                Change
              </button>
            </div>

            <form onSubmit={submit} className="mt-7 space-y-9">
              {error ? <Alert>{error}</Alert> : null}

              <section>
                <h2 className="text-[15px] font-semibold text-ink">Your details</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" htmlFor="fullName" required>
                    <Input
                      id="fullName"
                      value={form.fullName}
                      onChange={update('fullName')}
                      required
                      autoComplete="name"
                    />
                  </Field>
                  <Field label="Email address" htmlFor="email" required>
                    <Input
                      id="email"
                      type="email"
                      value={form.email}
                      onChange={update('email')}
                      required
                      autoComplete="email"
                      spellCheck={false}
                    />
                  </Field>
                  <Field
                    label="Create a password"
                    htmlFor="password"
                    required
                    hint="At least 8 characters, including a letter and a number."
                  >
                    <Input
                      id="password"
                      type="password"
                      value={form.password}
                      onChange={update('password')}
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="Phone number (optional)" htmlFor="phone">
                    <Input
                      id="phone"
                      type="tel"
                      value={form.phone}
                      onChange={update('phone')}
                      autoComplete="tel"
                    />
                  </Field>
                </div>
              </section>

              {role !== 'VOLUNTEER' ? (
                <section>
                  <h2 className="text-[15px] font-semibold text-ink">
                    {role === 'SHELTER' ? 'About your shelter' : 'About your collection centre'}
                  </h2>
                  <p className="mt-1 text-meta leading-5 text-muted">
                    This helps volunteers and other organisations find you.
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field
                      label={role === 'SHELTER' ? 'Shelter or group name' : 'Collection centre name'}
                      htmlFor="organisationName"
                      required
                      className="sm:col-span-2"
                    >
                      <Input
                        id="organisationName"
                        value={form.organisationName}
                        onChange={update('organisationName')}
                        required
                        autoComplete="organization"
                      />
                    </Field>
                    <Field label="Main contact" htmlFor="contactName" required>
                      <Input
                        id="contactName"
                        value={form.contactName}
                        onChange={update('contactName')}
                        required
                      />
                    </Field>
                    <Field label="Contact email" htmlFor="contactEmail" required>
                      <Input
                        id="contactEmail"
                        type="email"
                        value={form.contactEmail}
                        onChange={update('contactEmail')}
                        required
                      />
                    </Field>
                    <Field label="Contact phone" htmlFor="contactPhone" required>
                      <Input
                        id="contactPhone"
                        type="tel"
                        value={form.contactPhone}
                        onChange={update('contactPhone')}
                        required
                      />
                    </Field>
                    <Field label="Address" htmlFor="addressLine1" required>
                      <Input
                        id="addressLine1"
                        value={form.addressLine1}
                        onChange={update('addressLine1')}
                        required
                        autoComplete="address-line1"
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
                    <Field label="City" htmlFor="city" required>
                      <Input
                        id="city"
                        value={form.city}
                        onChange={update('city')}
                        required
                        autoComplete="address-level2"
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
                    <Field label="Postcode" htmlFor="postcode" required>
                      <Input
                        id="postcode"
                        value={form.postcode}
                        onChange={update('postcode')}
                        required
                        autoComplete="postal-code"
                      />
                    </Field>
                  </div>
                </section>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-meta font-medium text-muted hover:text-ink"
                >
                  Back
                </button>
                <Button type="submit" variant="accent" size="lg" loading={submitting}>
                  Create my account
                </Button>
              </div>
            </form>
          </section>
        ) : null}
      </main>
    </div>
  );
}
