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
        'inline-flex items-baseline gap-1 whitespace-nowrap text-wordmark font-bold leading-none tracking-[-0.035em] text-forest-700',
        className,
      )}
    >
      Blanket Run
      {mark ? (
        <span
          aria-hidden="true"
          className="mb-0.5 inline-block h-2 w-2 shrink-0 rounded-full bg-vermilion-500"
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
