'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Menu, X } from 'lucide-react';
import { useAuth } from './auth-context';
import { Wordmark } from './brand';
import { roleLabel } from '@/lib/format';
import type { Role } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
}

const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/admin/requests', label: 'Requests' },
    { href: '/admin/inventory', label: 'Supplies' },
    { href: '/admin/deliveries', label: 'Deliveries' },
    { href: '/admin/organisations', label: 'Centres and shelters' },
    { href: '/admin/users', label: 'People' },
    { href: '/admin/volunteers', label: 'Volunteers' },
    { href: '/admin/activity', label: 'Activity' },
  ],
  COLLECTION_CENTRE: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/centre/inventory', label: 'Supplies' },
    { href: '/centre/requests', label: 'Requests' },
    { href: '/centre/deliveries', label: 'Deliveries' },
    { href: '/centre/profile', label: 'Profile' },
  ],
  SHELTER: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/shelter/supplies', label: 'Find supplies' },
    { href: '/shelter/requests', label: 'My requests' },
    { href: '/shelter/deliveries', label: 'Deliveries' },
    { href: '/shelter/profile', label: 'Profile' },
  ],
  VOLUNTEER: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/volunteer/tasks', label: 'Find a delivery' },
    { href: '/volunteer/deliveries', label: 'My deliveries' },
    { href: '/volunteer/history', label: 'History' },
    { href: '/volunteer/profile', label: 'Profile' },
  ],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  if (!user) return null;

  const items = NAV[user.role];

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const isActive = (href: string) =>
    pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`));

  const roleContext = `${roleLabel(user.role)}${user.organisation ? ` · ${user.organisation.name}` : ''}`;

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-control focus:bg-forest-700 focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface shadow-sm">
        <div className="mx-auto w-full max-w-ledger px-4 sm:px-6 lg:px-10">
          <div className="flex h-16 items-center justify-between gap-4 lg:h-[72px]">
            <Wordmark href="/dashboard" />

            <div className="flex items-center gap-4">
              <div className="hidden text-right md:block">
                <p className="text-meta font-bold text-ink">{user.fullName}</p>
                <p className="text-label text-muted">{roleContext}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden h-10 items-center rounded-control border border-line bg-surface px-3 text-meta font-semibold text-forest-700 transition-colors hover:border-forest-600 hover:bg-forest-50 md:inline-flex"
              >
                Sign out
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
                className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-line bg-surface text-forest-700 transition-colors hover:border-forest-600 hover:bg-forest-50 lg:hidden"
              >
                <Menu size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <nav aria-label="Main" className="hidden pb-2 lg:block">
            <ul className="flex items-stretch gap-1">
              {items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href} className="flex">
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={clsx(
                        'relative flex h-10 items-center whitespace-nowrap rounded-t-control px-3 text-meta font-semibold transition-colors',
                        active ? 'bg-forest-50 text-forest-700' : 'text-muted hover:bg-paper hover:text-forest-700',
                      )}
                    >
                      {item.label}
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-3 bottom-0 h-[3px] bg-vermilion-500"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        aria-label="Workspace navigation"
        onClose={() => setMobileOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setMobileOpen(false);
        }}
        className="m-0 h-[100dvh] max-h-none w-full max-w-none border-0 bg-paper p-0 backdrop:bg-ink/40 lg:hidden"
      >
        <div className="flex min-h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-line bg-surface px-4">
            <Wordmark />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              autoFocus
              className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-line text-forest-700"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Workspace" className="flex-1 px-4 py-4">
            <ul className="border-t border-line">
              {items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href} className="border-b border-line">
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={clsx(
                        'flex min-h-[52px] items-center justify-between gap-4 rounded-control px-3 py-3 text-base font-semibold transition-colors',
                        active ? 'bg-forest-50 text-forest-700' : 'text-muted hover:bg-surface',
                      )}
                    >
                      {item.label}
                      {active ? (
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-vermilion-500" />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t border-line px-4 py-5">
            <p className="text-sm font-medium text-ink">{user.fullName}</p>
            <p className="mt-0.5 text-label text-muted">{roleContext}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-control bg-forest-700 px-3 text-meta font-bold text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </dialog>

      <main
        id="main-content"
        className="mx-auto w-full max-w-ledger px-4 py-8 sm:px-6 lg:px-10 lg:py-10"
      >
        {children}
      </main>

      <footer className="mx-auto w-full max-w-ledger border-t border-line px-4 pb-6 pt-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-label text-subtle">
          <span>Blanket Run</span>
          <span>{roleContext}</span>
        </div>
      </footer>
    </div>
  );
}
