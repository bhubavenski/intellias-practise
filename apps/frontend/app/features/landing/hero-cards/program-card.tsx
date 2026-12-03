import { PencilSquareIcon } from '@heroicons/react/24/outline';
import { Folder } from '~/components/ui/folder';

const READER_COLORS = ['bg-[#2f6fe4]', 'bg-[#ef8a4c]'];

export function ProgramCard({ books }: { books: ProgramBook[] }) {
  return (
    <div className="w-80">
      <Folder title="Reading program" className="-rotate-2">
        <ul className="flex flex-col gap-3">
          {books.map((book) => (
            <ProgramBookRow key={book.title} book={book} />
          ))}
        </ul>
      </Folder>
    </div>
  );
}

function ProgramBookRow({ book }: { book: ProgramBook }) {
  const readers = book.readers.map((initial, index) => ({
    initial,
    className: `grid size-5 place-items-center rounded-full text-[9px] text-white ring-2 ring-white ${READER_COLORS[index]}`,
  }));
  const progressStyle = { width: `${book.progress}%` };
  const progressLabel = `${book.progress}%`;

  return (
    <li className="rounded-2xl bg-white/90 p-3 text-left">
      <div className="flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-md bg-ink-950 text-white">
          <PencilSquareIcon className="size-3" />
        </span>
        <span className="flex-1 truncate text-xs font-medium text-ink-950">{book.title}</span>
        <span className="flex -space-x-1.5">
          {readers.map((reader) => (
            <span key={reader.initial} className={reader.className}>
              {reader.initial}
            </span>
          ))}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3 text-[10px] text-ink-400">
        <span className="w-10">{book.due}</span>
        <span className="h-1.5 flex-1 rounded-full bg-neutral-200">
          <span
            className="block h-full rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            style={progressStyle}
          />
        </span>
        <span className="w-7 text-right text-ink-700">{progressLabel}</span>
      </div>
    </li>
  );
}

export type ProgramBook = { title: string; due: string; progress: number; readers: string[] };
