import Link from 'next/link';
import { Wordmark } from '@/components/brand';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-ledger px-4 py-16 sm:px-6 lg:px-10">
        <div className="max-w-xl border-t border-line pt-6">
          <p className="text-label font-medium text-vermilion-700">Page not found</p>
          <h1 className="mt-3 font-sans text-title font-semibold leading-tight tracking-[-0.02em] sm:text-display-xs">
            We couldn&apos;t find that page.
          </h1>
          <p className="mt-3 text-body leading-6 text-muted">
            The address may be wrong. Head back to your dashboard to keep going.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-flex h-10 items-center bg-ink px-4 text-meta font-medium text-bone transition-colors hover:bg-ink/85"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
