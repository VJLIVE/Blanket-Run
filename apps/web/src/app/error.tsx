'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/brand';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-ledger px-4 py-16 sm:px-6 lg:px-10">
        <div className="max-w-xl border-t border-line pt-6">
          <p className="text-label font-medium text-vermilion-700">Something went wrong</p>
          <h1 className="mt-3 font-sans text-title font-semibold leading-tight tracking-[-0.02em] sm:text-display-xs">
            We couldn&apos;t load this page.
          </h1>
          <p className="mt-3 text-body leading-6 text-muted">
            Your information is safe. Try again, or go back to your dashboard.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 items-center bg-ink px-4 text-meta font-medium text-bone transition-colors hover:bg-ink/85"
            >
              Try again
            </button>
            <Link
              href="/dashboard"
              className="border-b border-ink text-meta font-medium text-ink"
            >
              Back to dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
