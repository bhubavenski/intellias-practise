import { BookmarkIcon } from '@heroicons/react/24/outline';
import { Folder } from '~/components/ui/folder';
import { Tile } from '~/components/ui/tile';

export function NoteCard({ note }: { note: string }) {
  return (
    <div className="relative w-80">
      <div className="absolute top-16 -left-16 -rotate-12">
        <Folder className="h-48 w-72" />
      </div>
      <div className="relative ml-6 w-64 -rotate-6 bg-[#fde68a] px-6 pt-7 pb-8 shadow-[0_18px_30px_-14px_rgba(0,0,0,0.35)]">
        <span className="absolute -top-2 left-1/2 size-4 rounded-full bg-[#e2452f] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.2)]" />
        <p className="font-hand text-2xl leading-7 text-ink-950">{note}</p>
      </div>
      <Tile className="absolute top-36 left-0">
        <span className="grid size-11 place-items-center rounded-xl bg-linear-to-b from-gold-300 to-gold-500 text-ink-950 shadow-[0_4px_10px_-2px_rgba(242,169,0,0.6)]">
          <BookmarkIcon className="size-6" />
        </span>
      </Tile>
    </div>
  );
}
