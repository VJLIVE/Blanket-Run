'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-context';
import { Wordmark } from '@/components/brand';
import { Alert, Button, Field, Input } from '@/components/ui';
import { errorMessage } from '@/lib/api';

const demoAccounts = [
  { label: 'Administrator', email: 'admin@blanketrun.org', password: 'Admin123!' },
  { label: 'Collection centre', email: 'north@blanketrun.org', password: 'Centre123!' },
  { label: 'Shelter', email: 'harbour@blanketrun.org', password: 'Shelter123!' },
  { label: 'Volunteer', email: 'maya@blanketrun.org', password: 'Volunteer123!' },
];

export default function LoginPage() {
  const { login, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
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
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center justify-between px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
          <Link href="/" className="text-meta font-medium text-muted hover:text-ink">
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-ledger lg:grid-cols-12">
        <div className="flex items-center px-4 py-12 sm:px-6 lg:col-span-7 lg:px-10 lg:py-16">
          <div className="w-full max-w-[27rem]">
            <h1 className="font-serif text-display-xl font-medium leading-[1.04] tracking-[-0.03em] sm:text-display-3xl">
              Welcome back
              <span className="text-vermilion-600">.</span>
            </h1>
            <p className="mt-3 text-body leading-6 text-muted">
              Sign in to ask for supplies, share what you have or deliver a collection.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              {error ? <Alert>{error}</Alert> : null}
              <Field label="Email address" htmlFor="email" required>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@organisation.org"
                  spellCheck={false}
                />
              </Field>
              <Field label="Password" htmlFor="password" required>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Your password"
                />
              </Field>
              <Button type="submit" size="lg" variant="accent" loading={submitting} className="w-full">
                Sign in
              </Button>
            </form>

            <div className="mt-8 border-t border-line pt-4">
              <p className="text-meta text-muted">
                New to Blanket Run?{' '}
                <Link href="/register" className="font-medium text-ink underline underline-offset-4">
                  Choose how you would like to help
                </Link>
              </p>
            </div>

            <div className="mt-8 lg:hidden">
              <DemoAccounts
                onSelect={(account) => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
                dark={false}
              />
            </div>
          </div>
        </div>

        <aside className="border-t border-vermilion-500 bg-ink px-4 py-12 text-bone sm:px-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:px-10 lg:py-16">
          <div className="flex h-full flex-col gap-12">
            <div>
              <p className="text-label font-medium text-bone/60">A local relief network</p>
              <h2 className="mt-4 max-w-[14ch] font-serif text-display-sm font-medium leading-[1.1] tracking-[-0.025em] text-bone">
                One place to ask, give and deliver.
              </h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-bone/65">
                If your team is already on Blanket Run, use the details they shared with you.
              </p>
            </div>

            <div className="hidden lg:block">
              <DemoAccounts
                onSelect={(account) => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
                dark
              />
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function DemoAccounts({
  onSelect,
  dark,
}: {
  onSelect: (account: (typeof demoAccounts)[number]) => void;
  dark: boolean;
}) {
  return (
    <div className={dark ? 'border-t border-bone/25 pt-4' : 'border-t border-line pt-4'}>
      <p className={dark ? 'text-label font-medium text-bone/60' : 'text-meta font-medium text-muted'}>
        Try a demo account
      </p>
      <p className={dark ? 'mt-1 text-meta text-bone/50' : 'mt-1 text-meta text-subtle'}>
        Select one to fill the form.
      </p>
      <div className={dark ? 'mt-3 border-t border-bone/15' : 'mt-3 border-t border-line'}>
        {demoAccounts.map((account) => (
          <button
            key={account.email}
            type="button"
            onClick={() => onSelect(account)}
            className={
              dark
                ? 'flex w-full items-center justify-between gap-3 border-b border-bone/15 py-2.5 text-left transition-colors hover:bg-bone/5'
                : 'flex w-full items-center justify-between gap-3 border-b border-line py-2.5 text-left transition-colors hover:bg-sunken/60'
            }
          >
            <span>
              <span
                className={
                  dark ? 'block text-label font-semibold text-bone' : 'block text-label font-semibold text-ink'
                }
              >
                {account.label}
              </span>
              <span className={dark ? 'block text-micro text-bone/55' : 'block text-micro text-subtle'}>
                {account.email}
              </span>
            </span>
            <span className={dark ? 'text-meta text-bone/65' : 'text-meta text-subtle'}>Use</span>
          </button>
        ))}
      </div>
    </div>
  );
}
