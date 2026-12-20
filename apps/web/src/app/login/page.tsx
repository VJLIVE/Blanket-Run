'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-context';
import { Wordmark } from '@/components/brand';
import { Alert, Button, Field, Input, PasswordInput } from '@/components/ui';
import { errorMessage } from '@/lib/api';

const demoAccounts = [
  { label: 'Administrator', email: 'admin@blanketrun.org', password: 'Admin123!' },
  { label: 'Collection centre', email: 'north@blanketrun.org', password: 'Centre123!' },
  { label: 'Shelter', email: 'harbour@blanketrun.org', password: 'Shelter123!' },
  { label: 'Volunteer', email: 'maya@blanketrun.org', password: 'Volunteer123!' },
];

type FieldErrors = {
  email?: string;
  password?: string;
};

export default function LoginPage() {
  const { login, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [selectedDemo, setSelectedDemo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const selectDemo = (account: (typeof demoAccounts)[number]) => {
    setEmail(account.email);
    setPassword(account.password);
    setSelectedDemo(account.email);
    setError(null);
    setFieldErrors({});
  };

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!email.trim()) {
      next.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!password) {
      next.password = 'Enter your password.';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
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
          <div className="flex items-center gap-4">
            <Link href="/" className="rounded-control px-2 py-2 text-meta font-semibold text-forest-700 hover:bg-forest-50">
              Back to home
            </Link>
            <Link
              href="/register"
              className="hidden min-h-10 items-center rounded-control bg-vermilion-500 px-3 text-meta font-bold text-ink hover:bg-vermilion-400 sm:inline-flex"
            >
              Join the network
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-ledger gap-6 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10 lg:px-10 lg:py-12">
        <div className="flex items-center justify-center">
          <div className="surface-panel w-full max-w-[32rem] p-5 sm:p-8">
            <p className="inline-flex rounded-full bg-forest-50 px-3 py-1 text-label font-bold text-forest-700">
              Sign in to your local network
            </p>
            <h1 className="mt-4 text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-forest-700 sm:text-display-4xl">
              Welcome back
            </h1>
            <p className="mt-3 max-w-[40ch] text-body leading-6 text-muted">
              Follow requests, update supplies or coordinate a delivery.
            </p>

            <form onSubmit={submit} className="mt-6" noValidate>
              {error ? (
                <Alert className="mb-5" tone="error">
                  {error}
                </Alert>
              ) : null}

              <div className="space-y-4">
                <Field label="Email address" htmlFor="email" required error={fieldErrors.email}>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setSelectedDemo(null);
                      if (fieldErrors.email)
                        setFieldErrors((current) => ({ ...current, email: undefined }));
                    }}
                    placeholder="you@organisation.org"
                    spellCheck={false}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    disabled={submitting}
                  />
                </Field>

                <Field label="Password" htmlFor="password" required error={fieldErrors.password}>
                  <PasswordInput
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setSelectedDemo(null);
                      if (fieldErrors.password)
                        setFieldErrors((current) => ({ ...current, password: undefined }));
                    }}
                    placeholder="Your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    disabled={submitting}
                  />
                </Field>
              </div>

              <Button type="submit" size="lg" variant="accent" loading={submitting} className="mt-5 w-full">
                Sign in
              </Button>
            </form>

            <div className="mt-6 border-t border-line pt-4">
              <p className="text-meta text-muted">
                New to Blanket Run?{' '}
                <Link
                  href="/register"
                  className="font-bold text-forest-700 underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-forest-600"
                >
                  Choose how you&apos;d like to help
                </Link>
              </p>
            </div>
            <DemoAccounts selectedEmail={selectedDemo} onSelect={selectDemo} />
          </div>
        </div>

        <aside className="relative hidden min-h-[34rem] overflow-hidden rounded-surface bg-forest-700 shadow-card lg:block">
          <Image
            src="/images/volunteers-sorting-clothing.jpg"
            alt="Volunteers sorting donated clothing for a community collection"
            fill
            priority
            unoptimized
            sizes="(min-width: 1024px) 52vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-forest-700/95 p-6 text-white xl:p-8">
            <p className="text-label font-bold uppercase tracking-label text-white/75">
              A shared effort
            </p>
            <h2 className="mt-2 max-w-[16ch] text-display-xl font-bold leading-tight">
              Ask, share and deliver - together.
            </h2>
            <p className="mt-3 max-w-[42ch] text-body leading-6 text-white/85">
              If your team is already on Blanket Run, sign in with the details they shared with you.
            </p>
            <p className="mt-4 text-label text-white/70">
              Archive volunteer photo. U.S. Navy, public domain.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}

function DemoAccounts({
  onSelect,
  selectedEmail,
}: {
  onSelect: (account: (typeof demoAccounts)[number]) => void;
  selectedEmail: string | null;
}) {
  return (
    <details className="mt-5 border-t border-line pt-3">
      <summary className="min-h-11 cursor-pointer py-2 text-meta font-semibold text-forest-700 hover:text-forest-600">
        Have a demo account?
      </summary>
      <p className="mb-2 text-label text-muted">Choose an example role to fill the sign-in form.</p>
      <div className="divide-y divide-line rounded-control border border-line bg-paper px-3">
        {demoAccounts.map((account) => {
          const selected = selectedEmail === account.email;
          return (
            <button
              key={account.email}
              type="button"
              onClick={() => onSelect(account)}
              aria-pressed={selected}
              className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-meta hover:text-forest-700"
            >
              <span>
                <span className="block font-semibold text-ink">{account.label}</span>
                <span className="block text-label text-muted">{account.email}</span>
              </span>
              <span className="shrink-0 text-label font-bold text-forest-700">
                {selected ? 'Selected' : 'Use'}
              </span>
            </button>
          );
        })}
      </div>
    </details>
  );
}
