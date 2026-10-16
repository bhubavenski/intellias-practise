import { LogoMark } from '~/components/logo-mark';
import { ButtonLink } from '~/components/ui/button';
import { MeetupCard } from './hero-cards/meetup-card';
import { NoteCard } from './hero-cards/note-card';
import { ProgramCard } from './hero-cards/program-card';
import { RatingsCard } from './hero-cards/ratings-card';
import {
  SAMPLE_MEETUP,
  SAMPLE_NOTE,
  SAMPLE_PROGRAM,
  SAMPLE_RATINGS,
} from './hero-cards/sample-content';

const FLOATING = 'absolute hidden animate-float motion-reduce:animate-none lg:block';
const NOTE_PLACE = `${FLOATING} top-14 left-6 2xl:left-14`;
const MEETUP_PLACE = `${FLOATING} top-8 -right-6 [animation-delay:-2.5s] 2xl:right-6`;
const PROGRAM_PLACE = `${FLOATING} -bottom-14 left-10 [animation-delay:-4.5s] 2xl:left-20`;
const RATINGS_PLACE = `${FLOATING} -right-4 -bottom-12 [animation-delay:-1s] 2xl:right-12`;

export function Hero() {
  return (
    <section className="relative mx-2 mb-2 overflow-hidden rounded-[2rem] border border-line bg-dots sm:mx-3 sm:mb-3">
      <div aria-hidden="true">
        <div className={NOTE_PLACE}>
          <NoteCard note={SAMPLE_NOTE} />
        </div>
        <div className={MEETUP_PLACE}>
          <MeetupCard meetup={SAMPLE_MEETUP} />
        </div>
        <div className={PROGRAM_PLACE}>
          <ProgramCard books={SAMPLE_PROGRAM} />
        </div>
        <div className={RATINGS_PLACE}>
          <RatingsCard ratings={SAMPLE_RATINGS} />
        </div>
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
