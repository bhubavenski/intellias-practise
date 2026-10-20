type BookCoverProps = { title: string; coverUrl: string | null };

/** A book without a cover gets a plain one with its title. */
export function BookCover({ title, coverUrl }: BookCoverProps) {
  const label = `Cover of ${title}`;

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-l-xs rounded-r-md shadow-book-cover">
      {coverUrl ? (
        <img src={coverUrl} alt={label} className="size-full object-cover" />
      ) : (
        <div
          role="img"
          aria-label={label}
          className="grid size-full place-items-center bg-book-ink p-8 text-center font-book-title text-3xl leading-tight wrap-anywhere text-book-panel"
        >
          {title}
        </div>
      )}
      <div aria-hidden className="pointer-events-none absolute inset-0 book-spine" />
    </div>
  );
}
