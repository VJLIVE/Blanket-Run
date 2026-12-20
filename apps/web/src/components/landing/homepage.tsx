import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  HandHeart,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Wordmark } from '@/components/brand';
import { MobileNavigation } from '@/components/landing/mobile-navigation';
import { MovementLedger } from '@/components/landing/movement-ledger';
import { NetworkMetrics } from '@/components/landing/network-metrics';

const participation = [
  {
    title: 'I need supplies',
    description: 'For shelters requesting winter essentials for their community.',
    href: '/register?role=shelter',
    icon: HandHeart,
  },
  {
    title: 'I have supplies',
    description: 'For collection centres listing stock that can be reserved.',
    href: '/register?role=collection-centre',
    icon: PackageCheck,
  },
  {
    title: 'I want to volunteer',
    description: 'For neighbours who can claim a delivery and record its progress.',
    href: '/register?role=volunteer',
    icon: Truck,
  },
];

const coordination = [
  {
    role: 'Shelter',
    status: 'Request submitted',
    title: 'Share what is needed',
    description: 'Shelters record the requested items and quantities in a supply request.',
    icon: ClipboardList,
  },
  {
    role: 'Administrator or collection centre',
    status: 'Request approved',
    title: 'Review the request',
    description:
      'An administrator or collection centre reviews the request. Only approved requests can move to allocation.',
    icon: ShieldCheck,
  },
  {
    role: 'Administrator or collection centre',
    status: 'Stock reserved',
    title: 'Confirm supplies and create delivery tasks',
    description:
      'Available stock is reserved in a transaction. If there is not enough stock to fill the request, the reservation is rolled back.',
    icon: PackageCheck,
  },
  {
    role: 'Volunteer',
    status: 'Delivery tracked',
    title: 'Claim the run and record each handover',
    description:
      'A volunteer claims an available task, then records pickup, transit and delivery updates in its history.',
    icon: Truck,
  },
];

export function HomePage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-forest-700 focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-ledger items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <Wordmark href="/" />
          <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
            <a href="#how-it-works" className="text-meta font-semibold text-muted hover:text-forest-700">
              How it works
            </a>
            <a href="#community" className="text-meta font-semibold text-muted hover:text-forest-700">
              Community activity
            </a>
            <a href="#transparency" className="text-meta font-semibold text-muted hover:text-forest-700">
              Transparency
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden min-h-11 items-center rounded-control px-3 text-meta font-semibold text-forest-700 hover:bg-forest-50 sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center rounded-control bg-vermilion-500 px-4 text-meta font-bold text-ink transition-colors hover:bg-vermilion-400"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Get involved</span>
            </Link>
            <MobileNavigation />
          </div>
        </div>
      </header>

      <main id="main-content">
        <section aria-labelledby="hero-heading" className="bg-paper">
          <div className="mx-auto grid w-full max-w-ledger lg:min-h-[37rem] lg:grid-cols-2">
            <div className="flex flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-16">
              <p className="inline-flex w-fit items-center gap-2 rounded-full bg-forest-50 px-3 py-1.5 text-label font-bold text-forest-700">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-forest-600" />
                A local winter relief network
              </p>
              <h1
                id="hero-heading"
                className="mt-6 max-w-[13ch] text-display-4xl font-bold leading-[1.04] tracking-[-0.04em] text-forest-700 sm:text-display-6xl"
              >
                Winter help, closer to home.
              </h1>
              <p className="mt-5 max-w-[48ch] text-lead leading-7 text-muted">
                Blanket Run helps local shelters ask for essentials, collection centres share what
                they have, and volunteers get supplies to the right place.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex min-h-12 items-center gap-2 rounded-control bg-forest-700 px-5 text-meta font-bold text-white transition-colors hover:bg-forest-600"
                >
                  Find your place in the network
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-12 items-center rounded-control px-4 text-meta font-bold text-forest-700 hover:bg-forest-50"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-6 max-w-[54ch] border-l-4 border-vermilion-500 pl-3 text-meta leading-5 text-muted">
                One shared place to coordinate requests, supplies and deliveries with your local
                network.
              </p>
            </div>

            <figure className="flex min-h-[22rem] flex-col bg-forest-700 lg:min-h-[37rem]">
              <div className="relative min-h-[20rem] flex-1 overflow-hidden sm:min-h-[25rem] lg:min-h-0">
                <Image
                  src="/images/volunteers-sorting-clothing.jpg"
                  alt="Volunteers sorting donated clothing into bags at a community hall"
                  fill
                  priority
                  unoptimized
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover object-[38%_44%]"
                />
              </div>
              <figcaption className="px-4 py-3 text-meta leading-5 text-white/85 sm:px-6">
                Volunteers sorting donated clothing,{' '}
                <a
                  href="https://commons.wikimedia.org/wiki/File:US_Navy_110624-N-ZZ999-045_Volunteers_from_Misawa_Air_Base_sort_and_bag_clothes_donated_to_Japan_by_listeners_of_the_Seattle_area.jpg"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  U.S. Navy / Matthew M. Bradley
                </a>{' '}
                (public domain). Archive image, not a Blanket Run event.
              </figcaption>
            </figure>
          </div>
        </section>

        <section aria-labelledby="participate-heading" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-ledger px-4 py-9 sm:px-6 sm:py-11 lg:px-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="label-caps">Take part</p>
                <h2 id="participate-heading" className="mt-1 text-title font-bold text-ink">
                  There&apos;s a place for you here
                </h2>
              </div>
              <p className="max-w-[42ch] text-meta leading-5 text-muted">
                Choose the path that fits. We&apos;ll guide you through the right setup.
              </p>
            </div>
            <div className="grid gap-7 md:grid-cols-12 md:items-center md:gap-9">
              <nav aria-label="Ways to participate" className="md:col-span-6">
                <ul className="divide-y divide-line border-y border-line">
                  {participation.map(({ title, description, href, icon: Icon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="group flex min-h-24 items-center gap-4 rounded-control px-2 py-4 transition-colors hover:bg-forest-50 focus-visible:outline-offset-2"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-title-sm font-bold text-ink">{title}</span>
                          <span className="mt-1 block max-w-[42ch] text-body leading-6 text-muted">
                            {description}
                          </span>
                        </span>
                        <ArrowUpRight
                          size={18}
                          className="shrink-0 text-forest-700 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <figure className="overflow-hidden rounded-surface border border-line bg-paper md:col-span-6">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src="/images/clothing-centre-fema.jpg"
                    alt="Donated clothing sorted and displayed on racks at a collection centre"
                    fill
                    unoptimized
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover object-center"
                  />
                </div>
                <figcaption className="px-4 py-3 text-meta leading-5 text-muted sm:px-5">
                  Donated clothing at a Houston collection centre,{' '}
                  <a
                    href="https://commons.wikimedia.org/wiki/File:FEMA_-_15381_-_Photograph_by_Andrea_Booher_taken_on_09-03-2005_in_Texas.jpg"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-forest-700 underline underline-offset-2"
                  >
                    FEMA / Andrea Booher, 2005
                  </a>{' '}
                  (public domain). Archival photo, not a Blanket Run site.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 bg-paper">
          <div className="mx-auto grid w-full max-w-ledger gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-20">
            <div className="lg:col-span-4">
              <p className="label-caps">How the network works</p>
              <h2 className="mt-3 max-w-[15ch] text-display-2xl font-bold leading-tight tracking-[-0.035em] text-forest-700">
                From a request to a recorded handover.
              </h2>
              <p className="mt-4 max-w-[42ch] text-body leading-6 text-muted">
                The platform follows each request through review, stock allocation and volunteer
                delivery, with a clear next step for every role.
              </p>
              <Link
                href="/register"
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-control font-bold text-forest-700 underline decoration-vermilion-500 decoration-2 underline-offset-4 hover:text-forest-600"
              >
                Join your local network
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <figure className="mt-7 overflow-hidden rounded-surface border border-line bg-surface">
                <div className="relative aspect-[4/3]">
                  <Image
                    src="/images/blanket-distribution-aljazeera.jpg"
                    alt="People gathered beside blankets during an outdoor distribution"
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 34vw, 100vw"
                    className="object-cover object-center"
                  />
                </div>
                <figcaption className="px-3 py-2.5 text-meta leading-5 text-muted">
                  Blanket distribution,{' '}
                  <a
                    href="https://commons.wikimedia.org/wiki/File:Distribution_of_blankets.jpg"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-forest-700 underline underline-offset-2"
                  >
                    Al Jazeera English, 2011
                  </a>
                  , via Wikimedia Commons (
                  <a
                    href="https://creativecommons.org/licenses/by-sa/2.0/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-forest-700 underline underline-offset-2"
                  >
                    CC BY-SA 2.0
                  </a>
                  ; resized for web display). Archival image, not a Blanket Run event.
                </figcaption>
              </figure>
            </div>
            <div className="relative lg:col-span-8">
              <div
                aria-hidden="true"
                className="absolute bottom-8 left-5 top-8 w-px bg-line sm:left-6"
              />
              <ol className="space-y-5">
                {coordination.map(({ role, status, title, description, icon: Icon }) => (
                  <li key={title} className="relative flex gap-4 sm:gap-5">
                    <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-forest-700 sm:h-12 sm:w-12">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 border-b border-line pb-5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-label font-semibold uppercase tracking-label text-muted">
                          {role}
                        </span>
                        <span className="rounded-full bg-forest-50 px-2.5 py-1 text-label font-semibold text-forest-700">
                          {status}
                        </span>
                      </div>
                      <h3 className="mt-2 text-title-sm font-bold text-ink">{title}</h3>
                      <p className="mt-1 max-w-[65ch] text-body leading-6 text-muted">
                        {description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="community" className="scroll-mt-20 border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-ledger px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
            <div className="grid gap-7 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <p className="label-caps">Community activity</p>
                <h2 className="mt-3 max-w-[13ch] text-display-2xl font-bold leading-tight tracking-[-0.035em] text-forest-700">
                  Activity, as recorded.
                </h2>
                <p className="mt-4 max-w-[38ch] text-body leading-6 text-muted">
                  Public figures are drawn from stock, requests and delivery records entered by
                  participating groups. The delivery feed leaves out names and contact details.
                </p>
              </div>
              <div className="divide-y divide-line border-t border-line lg:col-span-8 lg:border-t-0">
                <div className="py-5 lg:pt-0">
                  <NetworkMetrics />
                </div>
                <div className="py-5">
                  <MovementLedger />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="transparency" className="scroll-mt-20 bg-forest-700 text-white">
          <div className="mx-auto grid w-full max-w-ledger gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10 lg:py-20">
            <div className="lg:col-span-6">
              <p className="text-label font-bold uppercase tracking-label text-white/75">
                Clear supply tracking
              </p>
              <h2 className="mt-3 max-w-[16ch] text-display-2xl font-bold leading-tight tracking-[-0.035em]">
                Follow each item from request to handover.
              </h2>
              <p className="mt-4 max-w-[50ch] text-body leading-6 text-white/85">
                When an approved request is allocated, stock reservations and delivery tasks are
                created together. Volunteer status updates are kept in the delivery history, rather
                than lost in a separate message thread.
              </p>
            </div>
            <dl className="divide-y divide-white/20 border-y border-white/20 lg:col-span-6">
              {[
                ['Available stock', 'Listed by a collection centre and not yet reserved.'],
                ['Reserved stock', 'Set aside when an approved request is allocated.'],
                [
                  'Delivery history',
                  'Available, claimed, picked up, in transit and delivered status updates.',
                ],
              ].map(([label, description]) => (
                <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-5">
                  <dt className="font-bold text-white">{label}</dt>
                  <dd className="text-body leading-6 text-white/80">{description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-paper">
          <div className="mx-auto flex w-full max-w-ledger flex-col gap-6 px-4 py-12 sm:px-6 sm:py-16 md:flex-row md:items-center md:justify-between lg:px-10">
            <div>
              <p className="label-caps">Make the next handover possible</p>
              <h2 className="mt-2 max-w-[20ch] text-display-xl font-bold leading-tight text-forest-700">
                Share what you can. Ask for what you need.
              </h2>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center gap-2 rounded-control bg-vermilion-500 px-5 font-bold text-ink hover:bg-vermilion-400"
              >
                Get involved
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center rounded-control border border-line bg-surface px-5 font-bold text-forest-700 hover:bg-forest-50"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto w-full max-w-ledger px-4 py-8 sm:px-6 lg:px-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div>
              <Wordmark />
              <p className="mt-2 max-w-xs text-meta leading-5 text-muted">
                Local coordination for winter essentials.
              </p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-meta font-semibold text-forest-700">
              <a href="#how-it-works" className="hover:underline">How it works</a>
              <a href="#community" className="hover:underline">Community activity</a>
              <a href="#transparency" className="hover:underline">Transparency</a>
              <Link href="/login" className="hover:underline">Sign in</Link>
              <Link href="/register" className="hover:underline">Get involved</Link>
            </nav>
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-label text-subtle">
            <span>© {year} Blanket Run. Access is managed by your local network.</span>
            <span>Archival photos: U.S. Navy, FEMA and Al Jazeera English.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
