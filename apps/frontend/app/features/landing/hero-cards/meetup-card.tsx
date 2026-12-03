import { CalendarIcon, ClockIcon } from '@heroicons/react/24/outline';
import { Folder } from '~/components/ui/folder';
import { Tile } from '~/components/ui/tile';

export function MeetupCard({ meetup }: { meetup: Meetup }) {
  return (
    <div className="relative w-80">
      <Folder title="Next meetup" className="rotate-6 pl-12">
        <div className="rounded-2xl bg-white/90 p-4 text-left">
          <p className="text-right text-[10px] tracking-wide text-ink-400 uppercase">
            {meetup.kind}
          </p>
          <p className="text-sm font-medium text-ink-950">{meetup.book}</p>
          <p className="text-xs text-ink-400">{meetup.details}</p>
          <p className="mt-4 text-center text-[11px] text-ink-400">Time</p>
          <p className="mt-1 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-300/35 px-2.5 py-1 text-xs text-ink-950">
              <ClockIcon className="size-3.5" />
              {meetup.time}
            </span>
          </p>
        </div>
      </Folder>
      <Tile className="absolute -top-2 -left-14 -rotate-6">
        <span className="flex flex-col items-center text-ink-950">
          <CalendarIcon className="size-5 text-ink-400" />
          <span className="text-2xl leading-7 font-medium">{meetup.day}</span>
          <span className="text-[10px] tracking-widest text-ink-400">{meetup.month}</span>
        </span>
      </Tile>
    </div>
  );
}

export type Meetup = {
  kind: string;
  book: string;
  details: string;
  time: string;
  day: string;
  month: string;
};
