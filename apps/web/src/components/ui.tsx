'use client';

import Link from 'next/link';
import { useState } from 'react';
import clsx from 'clsx';
import { AlertCircle, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import type { BadgeTone } from '@/lib/status';
import type { DeliveryStatus, Priority, RequestStatus } from '@/lib/types';
import { deliveryStatusTone, priorityTone, requestStatusTone } from '@/lib/status';
import { initials, priorityLabel, requestStatusLabel, deliveryStatusLabel } from '@/lib/format';

export { clsx as cn };

const BUTTON_VARIANTS = {
  primary:
    'bg-forest-700 text-white hover:bg-forest-600 active:bg-forest-700 focus-visible:outline-offset-4 disabled:bg-forest-700/35',
  secondary:
    'border border-line bg-surface text-ink hover:border-forest-600 hover:bg-forest-50 focus-visible:outline-offset-4 disabled:border-line disabled:text-subtle disabled:hover:bg-surface disabled:hover:text-subtle',
  accent:
    'bg-vermilion-500 text-ink hover:bg-vermilion-400 active:bg-vermilion-600 focus-visible:outline-offset-4 disabled:bg-vermilion-200',
  ghost:
    'text-forest-700 hover:bg-forest-50 active:bg-forest-100 focus-visible:outline-offset-4 disabled:text-subtle',
  danger:
    'bg-vermilion-700 text-white hover:bg-vermilion-600 active:bg-vermilion-700 focus-visible:outline-offset-4 disabled:bg-vermilion-300',
  'danger-outline':
    'border border-vermilion-300 bg-surface text-vermilion-700 hover:bg-vermilion-50 focus-visible:outline-offset-4 disabled:border-line disabled:text-subtle',
} as const;

const BUTTON_SIZES = {
  sm: 'h-9 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-[13px] gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
} as const;

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      data-size={size}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center whitespace-nowrap rounded-control font-semibold transition-colors duration-150 disabled:cursor-not-allowed',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {loading ? <Spinner className="h-3.5 w-3.5" /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        className ?? 'h-4 w-4',
      )}
    />
  );
}

export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
}: {
  href: string;
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      data-size={size}
      className={clsx(
        'inline-flex items-center justify-center whitespace-nowrap rounded-control font-semibold transition-colors duration-150',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function TextLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        'text-meta font-medium text-ink underline underline-offset-4 transition-colors hover:text-vermilion-700',
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx('field-base', className)} />;
}

export function PasswordInput({
  className,
  id,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        id={id}
        type={visible ? 'text' : 'password'}
        className={clsx('field-base pr-11', className)}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls={id}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition-colors hover:text-ink focus-visible:outline-offset-[-4px]"
      >
        {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={clsx('field-base appearance-none pr-8', className)}>
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={clsx('field-base min-h-24 resize-y', className)} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="text-meta font-medium text-muted"
      >
        {label}
        {required ? <span className="ml-1 text-vermilion-700">*</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="text-meta leading-5 text-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-meta font-medium text-vermilion-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={clsx(    'surface-panel p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <div className="max-w-2xl">
          <h2 className="text-title-sm font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h2>
          {description ? <p className="mt-1 text-meta leading-5 text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={clsx('pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-surface text-muted',
  pending: 'border-ochre-100 bg-ochre-50 text-ochre-700',
  approved: 'border-forest-100 bg-forest-50 text-forest-700',
  allocated: 'border-forest-700 bg-forest-700 text-white',
  fulfilled: 'border-moss-100 bg-moss-50 text-moss-700',
  rejected: 'border-vermilion-200 bg-vermilion-50 text-vermilion-700',
  cancelled: 'border-line bg-sunken/50 text-muted',
  available: 'border-line bg-surface text-ink',
  claimed: 'border-ochre-100 bg-ochre-50 text-ochre-700',
  transit: 'border-forest-100 bg-forest-50 text-forest-700',
  low: 'border-line text-subtle',
  normal: 'border-line text-muted',
  high: 'border-ochre-100 bg-ochre-50 text-ochre-700',
  critical: 'border-vermilion-200 bg-vermilion-50 text-vermilion-700',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-label font-semibold leading-4',
        BADGE_TONES[tone],
        className,
      )}
    >
      <span aria-hidden="true" className="h-1 w-1 shrink-0 bg-current" />
      {children}
    </span>
  );
}

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  return <Badge tone={requestStatusTone(status)}>{requestStatusLabel(status)}</Badge>;
}

export function DeliveryStatusPill({ status }: { status: DeliveryStatus }) {
  return <Badge tone={deliveryStatusTone(status)}>{deliveryStatusLabel(status)}</Badge>;
}

export function PriorityPill({ priority }: { priority: Priority }) {
  return <Badge tone={priorityTone(priority)}>{priorityLabel(priority)}</Badge>;
}

export function MetricStrip({
  children,
  className,
  columns = 4,
}: {
  children: React.ReactNode;
  className?: string;
  columns?: 2 | 3 | 4;
}) {
  return (
    <dl
      className={clsx(
        'grid gap-px overflow-hidden rounded-surface border border-line bg-line shadow-card',
        columns === 3
          ? 'grid-cols-1 md:grid-cols-3'
          : columns === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-2 md:grid-cols-4',
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function Metric({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-surface px-4 py-4 sm:px-5 sm:py-5">
      <dt className="text-label font-medium text-muted">{label}</dt>
      <dd
        className={clsx(
          'data-number mt-2 text-display-sm font-bold leading-none tracking-[-0.035em] sm:text-display-md',
          accent ? 'text-vermilion-700' : 'text-forest-700',
        )}
      >
        {value}
      </dd>
      {hint ? <p className="mt-2 text-meta leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 rounded-surface border border-line bg-surface p-5 shadow-card sm:flex-row sm:items-end sm:justify-between sm:p-6">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? <p className="label-caps">{eyebrow}</p> : null}
        <h1 className="mt-2 max-w-[22ch] text-display-3xl font-bold leading-[1.05] tracking-[-0.035em] text-ink sm:text-display-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-4 max-w-[52ch] text-body leading-6 text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={clsx('rounded-control bg-paper/70 p-4 text-left sm:p-5', compact ? 'py-5' : 'py-8')}>
      <div className="flex items-start gap-3">
        {icon ? <span className="mt-1 text-subtle">{icon}</span> : null}
        <div>
          <p className="max-w-[34ch] text-title font-semibold leading-tight tracking-[-0.02em] text-ink">
            {title}
          </p>
          {description ? (
            <p className="mt-2 max-w-[52ch] text-body leading-6 text-muted">{description}</p>
          ) : null}
          {action ? <div className="mt-4">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function Alert({
  tone = 'error',
  children,
  className,
}: {
  tone?: 'error' | 'info' | 'success';
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={clsx(
        'flex items-start gap-2.5 border px-3 py-2.5 text-body leading-5',
        tone === 'error' && 'border-vermilion-300 bg-vermilion-50 text-vermilion-800',
        tone === 'info' && 'border-forest-100 bg-forest-50 text-forest-700',
        tone === 'success' && 'border-moss-100 bg-moss-50 text-moss-700',
        className,
      )}
    >
      <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
  label = 'records',
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
      <p className="text-label text-muted">
        Page {page} of {totalPages} · {total} {label}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={13} aria-hidden="true" />
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          Next
          <ChevronRight size={13} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center border border-line bg-paper text-micro font-medium text-ink',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function FullPageLoader({ label = 'Loading Blanket Run' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <div
        className="flex flex-col items-center gap-3 text-meta text-muted"
        role="status"
        aria-live="polite"
      >
        <Spinner className="h-6 w-6 text-vermilion-600" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-11 animate-pulse bg-sunken/70" />
      ))}
    </div>
  );
}
