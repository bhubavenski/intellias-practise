type BookCoverProps = { title: string; coverUrl: string | null };

/** A book without a cover gets a plain one with its title. */
export function BookCover({ title, coverUrl }: BookCoverProps) {
  const label = `Cover of ${title}`;

  if (coverUrl) {
    return (
      <img src={coverUrl} alt={label} className="aspect-[2/3] w-full object-cover shadow-book-cover" />
    );
  }

  return (
    <div
      role="img"
      aria-label={label}
      className="grid aspect-[2/3] w-full place-items-center bg-book-ink p-8 text-center font-book-title text-3xl leading-tight wrap-anywhere text-book-panel shadow-book-cover"
    >
      {title}
    </div>
  );
}
