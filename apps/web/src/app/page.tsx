import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Wordmark } from '@/components/brand';
import { NetworkMetrics } from '@/components/landing/network-metrics';
import { MovementLedger } from '@/components/landing/movement-ledger';

const actions = [
  {
    label: 'I need supplies',
    description: 'For shelters and community groups',
    href: '/register?role=shelter',
  },
  {
    label: 'I have supplies',
    description: 'For donation points and collection centres',
    href: '/register?role=collection-centre',
  },
  {
    label: 'I want to volunteer',
    description: 'For people who can collect and deliver',
    href: '/register?role=volunteer',
  },
];

const steps = [
  {
    title: 'A shelter asks for what it needs.',
    body: 'Blankets, coats or other winter essentials for the people they support.',
  },
  {
    title: 'A local centre confirms what it can give.',
    body: 'Supplies are set aside, so the same items are not promised twice.',
  },
  {
    title: 'A volunteer collects and delivers.',
    body: 'They update each step, so the shelter knows when help is coming.',
  },
];

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
          <nav aria-label="Sections" className="hidden items-center gap-6 md:flex">
            <a href="#how-it-works" className="text-meta font-medium text-muted hover:text-ink">
              How it works
            </a>
            <a href="#community" className="text-meta font-medium text-muted hover:text-ink">
              Community activity
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden h-10 items-center px-2 text-meta font-medium text-ink hover:bg-sunken sm:inline-flex sm:px-3"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-10 items-center bg-vermilion-500 px-3 text-meta font-semibold text-ink transition-colors hover:bg-vermilion-400 sm:px-4"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Join Blanket Run</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto w-full max-w-ledger px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <h1 className="max-w-[16ch] font-serif text-display-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-display-5xl lg:text-display-6xl">
                Help someone stay warm this winter
                <span className="text-vermilion-600">.</span>
              </h1>
              <p className="mt-5 max-w-[56ch] text-lead leading-7 text-muted">
                Connect with local shelters, donate winter essentials and help volunteers get them
                to people who need them.
              </p>

              <div className="mt-8 grid gap-px border-y border-ink bg-line sm:grid-cols-3">
                {actions.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group flex min-h-[5.5rem] flex-col justify-between bg-paper p-4 transition-colors hover:bg-surface sm:px-4 sm:py-5"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="text-[15px] font-semibold text-ink">{action.label}</span>
                      <ArrowRight
                        size={16}
                        className="mt-0.5 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-vermilion-700"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-3 text-meta leading-5 text-muted">{action.description}</span>
                  </Link>
                ))}
              </div>

              <p className="mt-4 text-meta text-muted">
                Already helping?{' '}
                <Link href="/login" className="font-medium text-ink underline underline-offset-4">
                  Sign in to your account
                </Link>
                .
              </p>
            </div>

            <figure className="lg:col-span-5">
              <div className="relative aspect-[5/4] overflow-hidden border border-line bg-surface">
                <Image
                  src="/images/volunteers-sorting-clothing.jpg"
                  alt="Two volunteers sorting donated clothing into bags inside a community hall"
                  fill
                  priority
                  unoptimized
                  sizes="(min-width: 1024px) 38vw, 100vw"
                  className="object-cover object-[36%_45%] grayscale-[0.85] contrast-[1.02]"
                />
              </div>
              <figcaption className="mt-2 text-micro leading-4 text-subtle">
                Volunteers sorting donated clothing. Archive photo: U.S. Navy, public domain.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto grid w-full max-w-ledger gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-16">
            <div className="lg:col-span-7">
              <h2 className="font-serif text-display-lg font-medium leading-[1.05] tracking-[-0.03em] sm:text-display-3xl">
                How it works
              </h2>
              <p className="mt-3 max-w-[55ch] text-body leading-6 text-muted">
                A simple chain from a local request to someone&apos;s door.
              </p>

              <ol className="mt-8 border-t border-line">
                {steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="grid grid-cols-[2rem_1fr] gap-3 border-b border-line py-5 sm:gap-4"
                  >
                    <span className="font-serif text-title-sm leading-none text-vermilion-600">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-[15px] font-semibold text-ink">{step.title}</h3>
                      <p className="mt-1.5 max-w-[60ch] text-body leading-6 text-muted">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <figure className="lg:col-span-5 lg:pt-2">
              <div className="overflow-hidden border border-line bg-surface">
                <Image
                  src="/images/winter-clothing-and-blankets.jpg"
                  alt="A pile of winter coats, scarves and folded blankets waiting to be sorted"
                  width={1024}
                  height={1024}
                  unoptimized
                  sizes="(min-width: 1024px) 34vw, 100vw"
                  className="aspect-square w-full object-cover grayscale-[0.85] contrast-[1.02]"
                />
              </div>
              <figcaption className="mt-2 text-micro leading-4 text-subtle">
                Winter clothing and blankets waiting to be sorted. Photo: Kim Siever, CC0.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="community" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto w-full max-w-ledger px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
            <div className="max-w-2xl">
              <h2 className="font-serif text-display-lg font-medium leading-[1.05] tracking-[-0.03em] sm:text-display-3xl">
                Community activity
              </h2>
              <p className="mt-3 text-body leading-6 text-muted">
                Real updates from the network. Every delivery below was completed by a local
                volunteer.
              </p>
            </div>

            <div className="mt-8">
              <NetworkMetrics />
            </div>

            <div className="mt-8 max-w-4xl">
              <MovementLedger />
            </div>
          </div>
        </section>

        <section className="border-t border-ink bg-ink">
          <div className="mx-auto flex w-full max-w-ledger flex-col items-start justify-between gap-6 px-4 py-12 sm:flex-row sm:items-center sm:px-6 lg:px-10">
            <div>
              <h2 className="max-w-[18ch] font-serif text-display-lg font-medium leading-[1.05] tracking-[-0.03em] text-bone sm:text-display-xl">
                Help is closer when a community shares the load
                <span className="text-vermilion-500">.</span>
              </h2>
              <p className="mt-3 max-w-[48ch] text-body leading-6 text-bone/70">
                Join as a shelter, a collection centre or a volunteer. It takes a few minutes.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex h-11 items-center bg-vermilion-500 px-5 text-meta font-semibold text-ink transition-colors hover:bg-vermilion-400"
              >
                Join Blanket Run
              </Link>
              <Link
                href="/login"
                className="border-b border-bone/60 pb-0.5 text-meta font-medium text-bone hover:border-bone"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-ledger px-4 py-8 sm:px-6 lg:px-10">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div>
              <Wordmark />
              <p className="mt-2 max-w-xs text-meta leading-5 text-muted">
                Connecting local shelters, collection centres and volunteers.
              </p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-meta text-muted">
              <a href="#how-it-works" className="hover:text-ink">
                How it works
              </a>
              <a href="#community" className="hover:text-ink">
                Community activity
              </a>
              <Link href="/login" className="hover:text-ink">
                Sign in
              </Link>
              <Link href="/register" className="hover:text-ink">
                Join
              </Link>
            </nav>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-micro text-subtle">
            <span>© {year} Blanket Run. Access is managed by your local network.</span>
            <span>Photography: U.S. Navy (public domain), Kim Siever (CC0).</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
