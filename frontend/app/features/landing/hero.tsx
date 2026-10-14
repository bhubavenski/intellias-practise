import {
  BookmarkIcon,
  CalendarIcon,
  ChartBarIcon,
  ClockIcon,
  LightBulbIcon,
  PencilSquareIcon,
  WrenchIcon,
} from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { LogoMark } from '~/components/logo-mark';
import { ButtonLink } from '~/components/ui/button';

export function Hero() {
  return (
    <section className="relative mx-2 mb-2 overflow-hidden rounded-[2rem] border border-line bg-dots sm:mx-3 sm:mb-3">
      <div aria-hidden="true">
        <NoteCard />
        <MeetupCard />
        <ProgramCard />
        <RatingsCard />
      </div>

      <div className="relative flex min-h-[calc(100svh-4.75rem)] flex-col items-center justify-center px-6 py-24 text-center lg:min-h-[50rem] lg:justify-start lg:pt-50 lg:pb-24">
        <div className="mb-10 grid size-20 place-items-center rounded-3xl bg-white text-ink-950 shadow-tile">
          <LogoMark className="size-11" />
        </div>

        <h1 className="text-5xl leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
          <span className="block text-ink-950">Read, note, and discuss</span>{' '}
          <span className="block text-neutral-400">all in one place</span>
        </h1>

        <p className="mt-8 max-w-xl text-base text-ink-700 sm:text-lg">
          A social network for people who read to learn, from software engineering to law.
        </p>

        <ButtonLink to="/register" size="lg" className="mt-10">
          Join the community
        </ButtonLink>
      </div>
    </section>
  );
}

function Folder({
  title,
  className = '',
  children,
}: {
  title?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`relative rounded-3xl rounded-tl-none border border-white bg-white/60 p-5 shadow-card backdrop-blur-sm ${className}`}
    >
      <span className="absolute -top-4 -left-px h-4 w-24 rounded-t-2xl border border-b-0 border-white bg-white/60" />
      {title && <p className="mb-4 text-lg font-medium text-ink-950">{title}</p>}
      {children}
    </div>
  );
}

function Tile({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`grid size-20 place-items-center rounded-2xl bg-white shadow-tile ${className}`}
    >
      {children}
    </div>
  );
}

function NoteCard() {
  return (
    <div className="absolute top-14 left-6 hidden w-80 animate-float motion-reduce:animate-none lg:block 2xl:left-14">
      <div className="absolute top-16 -left-16 -rotate-12">
        <Folder className="h-48 w-72" />
      </div>
      <div className="relative ml-6 w-64 -rotate-6 bg-[#fde68a] px-6 pt-7 pb-8 shadow-[0_18px_30px_-14px_rgba(0,0,0,0.35)]">
        <span className="absolute -top-2 left-1/2 size-4 rounded-full bg-[#e2452f] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.2)]" />
        <p className="font-hand text-2xl leading-7 text-ink-950">
          Write your own notes and interpretations for every chapter you read.
        </p>
      </div>
      <Tile className="absolute top-36 left-0">
        <span className="grid size-11 place-items-center rounded-xl bg-linear-to-b from-gold-300 to-gold-500 text-ink-950 shadow-[0_4px_10px_-2px_rgba(242,169,0,0.6)]">
          <BookmarkIcon className="size-6" />
        </span>
      </Tile>
    </div>
  );
}

function MeetupCard() {
  return (
    <div className="absolute top-8 -right-6 hidden w-80 animate-float [animation-delay:-2.5s] motion-reduce:animate-none lg:block 2xl:right-6">
      <Folder title="Next meetup" className="rotate-6 pl-12">
        <div className="rounded-2xl bg-white/90 p-4 text-left">
          <p className="text-right text-[10px] tracking-wide text-ink-400 uppercase">
            Study circle
          </p>
          <p className="text-sm font-medium text-ink-950">Clean Architecture</p>
          <p className="text-xs text-ink-400">Chapters 1–5, in person</p>
          <p className="mt-4 text-center text-[11px] text-ink-400">Time</p>
          <p className="mt-1 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-300/35 px-2.5 py-1 text-xs text-ink-950">
              <ClockIcon className="size-3.5" />
              18:30 – 20:00
            </span>
          </p>
        </div>
      </Folder>
      <Tile className="absolute -top-2 -left-14 -rotate-6">
        <span className="flex flex-col items-center text-ink-950">
          <CalendarIcon className="size-5 text-ink-400" />
          <span className="text-2xl leading-7 font-medium">24</span>
          <span className="text-[10px] tracking-widest text-ink-400">OCT</span>
        </span>
      </Tile>
    </div>
  );
}

const PROGRAM = [
  { title: 'Clean Architecture', due: 'Oct 20', progress: 60, readers: ['M', 'I'] },
  { title: 'Refactoring', due: 'Nov 3', progress: 35, readers: ['A', 'D'] },
];

const READER_COLORS = ['bg-[#2f6fe4]', 'bg-[#ef8a4c]'];

function ProgramCard() {
  return (
    <div className="absolute -bottom-14 left-10 hidden w-80 animate-float [animation-delay:-4.5s] motion-reduce:animate-none lg:block 2xl:left-20">
      <Folder title="Reading program" className="-rotate-2">
        <ul className="flex flex-col gap-3">
          {PROGRAM.map((book) => (
            <li key={book.title} className="rounded-2xl bg-white/90 p-3 text-left">
              <div className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-md bg-ink-950 text-white">
                  <PencilSquareIcon className="size-3" />
                </span>
                <span className="flex-1 truncate text-xs font-medium text-ink-950">
                  {book.title}
                </span>
                <span className="flex -space-x-1.5">
                  {book.readers.map((initial, i) => (
                    <span
                      key={initial}
                      className={`grid size-5 place-items-center rounded-full text-[9px] text-white ring-2 ring-white ${READER_COLORS[i]}`}
                    >
                      {initial}
                    </span>
                  ))}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3 text-[10px] text-ink-400">
                <span className="w-10">{book.due}</span>
                <span className="h-1.5 flex-1 rounded-full bg-neutral-200">
                  <span
                    className="block h-full rounded-full bg-linear-to-r from-gold-300 to-gold-500"
                    style={{ width: `${book.progress}%` }}
                  />
                </span>
                <span className="w-7 text-right text-ink-700">{book.progress}%</span>
              </div>
            </li>
          ))}
        </ul>
      </Folder>
    </div>
  );
}

const RATINGS = [
  { label: 'Difficulty', value: '4.2', icon: ChartBarIcon, tilt: '-rotate-6' },
  { label: 'Practical', value: '4.8', icon: WrenchIcon, tilt: '-translate-y-2 rotate-2' },
  { label: 'Clarity', value: '3.9', icon: LightBulbIcon, tilt: 'rotate-6' },
];

function RatingsCard() {
  return (
    <div className="absolute -right-4 -bottom-12 hidden w-[23rem] animate-float [animation-delay:-1s] motion-reduce:animate-none lg:block 2xl:right-12">
      <Folder title="Rated beyond likes" className="-rotate-3 pb-16">
        <div className="flex justify-center gap-3 pt-1">
          {RATINGS.map(({ label, value, icon: RatingIcon, tilt }) => (
            <Tile key={label} className={`size-24 ${tilt}`}>
              <span className="flex flex-col items-center gap-0.5">
                <RatingIcon className="size-5 text-gold-500" />
                <span className="text-xl leading-6 font-medium text-ink-950">{value}</span>
                <span className="text-[10px] text-ink-400">{label}</span>
              </span>
            </Tile>
          ))}
        </div>
      </Folder>
    </div>
  );
}
