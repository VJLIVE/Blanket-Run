import Link from 'next/link';
import { Wordmark } from '@/components/brand';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-ledger px-4 py-16 sm:px-6 lg:px-10">
        <div className="surface-panel max-w-xl p-5 sm:p-7">
          <p className="text-label font-bold text-vermilion-700">Page not found</p>
          <h1 className="mt-3 text-title font-bold leading-tight tracking-[-0.02em] text-forest-700 sm:text-display-xs">
            We couldn&apos;t find that page.
          </h1>
          <p className="mt-3 text-body leading-6 text-muted">
            The address may be wrong. Head back to your dashboard to keep going.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-flex min-h-11 items-center rounded-control bg-forest-700 px-4 text-meta font-bold text-white transition-colors hover:bg-forest-600"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
