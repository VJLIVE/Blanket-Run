'use client';

import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <div className="relative md:hidden">
      <button
        type="button"
        aria-controls="mobile-navigation"
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close site navigation' : 'Open site navigation'}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-11 items-center gap-2 rounded-control border border-line bg-paper px-3 text-meta font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
      >
        <span>{isOpen ? 'Close' : 'Menu'}</span>
        {isOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
      </button>
      <nav
        id="mobile-navigation"
        aria-label="Mobile"
        className={`absolute right-0 top-[calc(100%+0.5rem)] z-40 w-[min(90vw,20rem)] gap-1 rounded-surface border border-line bg-surface p-2 shadow-card ${
          isOpen ? 'grid' : 'hidden'
        }`}
      >
        <a
          href="#how-it-works"
          onClick={close}
          className="flex min-h-11 items-center rounded-control px-3 text-meta font-semibold text-ink hover:bg-forest-50"
        >
          How it works
        </a>
        <a
          href="#community"
          onClick={close}
          className="flex min-h-11 items-center rounded-control px-3 text-meta font-semibold text-ink hover:bg-forest-50"
        >
          Community activity
        </a>
        <a
          href="#transparency"
          onClick={close}
          className="flex min-h-11 items-center rounded-control px-3 text-meta font-semibold text-ink hover:bg-forest-50"
        >
          Transparency
        </a>
        <Link
          href="/login"
          onClick={close}
          className="flex min-h-11 items-center rounded-control px-3 text-meta font-semibold text-ink hover:bg-forest-50"
        >
          Sign in
        </Link>
      </nav>
    </div>
  );
}
