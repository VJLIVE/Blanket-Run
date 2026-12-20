import Link from 'next/link';

export function NextStepPanel({
  title,
  body,
  href,
  label,
  aside,
}: {
  title: string;
  body: string;
  href: string;
  label: string;
  aside?: React.ReactNode;
}) {
  return (
    <section aria-labelledby="next-step-heading" className="grid overflow-hidden rounded-surface border border-forest-700 bg-forest-700 shadow-card lg:grid-cols-12">
      <div className="px-5 py-7 text-white sm:px-7 lg:col-span-8 lg:px-8 lg:py-8">
        <p className="text-label font-bold uppercase tracking-label text-white/75">Next step</p>
        <h2
          id="next-step-heading"
          className="mt-3 max-w-[24ch] text-display-sm font-bold leading-[1.08] tracking-[-0.03em] text-white"
        >
          {title}
        </h2>
        <p className="mt-3 max-w-[54ch] text-body leading-6 text-white/85">{body}</p>
        <Link
          href={href}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-control bg-vermilion-500 px-4 text-meta font-bold text-ink transition-colors hover:bg-vermilion-400"
        >
          {label}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
      {aside ? (
        <div className="border-t border-white/20 bg-surface px-5 py-6 text-ink sm:px-7 lg:col-span-4 lg:border-l lg:border-t-0 lg:px-8 lg:py-8">
          {aside}
        </div>
      ) : null}
    </section>
  );
}
