type BookCoverProps = { title: string; coverUrl: string | null };

/**
 * A book without a cover gets a plain one with its title, sized to the cover's width, so that it
 * fits a small cover in a list as well as the large one of a book's page.
 */
export function BookCover({ title, coverUrl }: BookCoverProps) {
  const label = `Cover of ${title}`;

  return (
    <div className="@container relative aspect-[2/3] w-full overflow-hidden rounded-l-xs rounded-r-md shadow-book-cover">
      {coverUrl ? (
        <img src={coverUrl} alt={label} className="size-full object-cover" />
      ) : (
        <div
          role="img"
          aria-label={label}
          className="grid size-full place-items-center bg-book-ink p-[12%] text-center font-book-title text-[clamp(0.75rem,12cqw,1.875rem)] leading-tight wrap-break-word hyphens-auto text-book-panel"
        >
          {title}
        </div>
      )}
      <div aria-hidden className="pointer-events-none absolute inset-0 book-spine" />
    </div>
  );
}
