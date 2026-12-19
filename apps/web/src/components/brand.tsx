import Link from 'next/link';
import clsx from 'clsx';

export function Wordmark({
  href,
  className,
  mark = true,
}: {
  href?: string;
  className?: string;
  mark?: boolean;
}) {
  const content = (
    <span
      className={clsx(
        'inline-flex items-baseline gap-1 font-serif text-wordmark font-semibold leading-none tracking-[-0.03em] text-ink',
        className,
      )}
    >
      Blanket <span className="italic">Run</span>
      {mark ? (
        <span
          aria-hidden="true"
          className="mb-0.5 inline-block h-[6px] w-[6px] shrink-0 bg-vermilion-500"
        />
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus-visible:outline-offset-4">
        {content}
      </Link>
    );
  }

  return content;
}
