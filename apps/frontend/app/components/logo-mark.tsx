/**
 * Three book spines on a shelf: the Library Community mark. public/favicon.svg draws the same mark
 * for the browser's tab, so a change here goes there too.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <rect x="3" y="5" width="4.5" height="14" rx="1.5" fill="currentColor" />
      <rect x="9" y="3" width="4.5" height="16" rx="1.5" fill="currentColor" />
      <rect
        x="15.2"
        y="5.6"
        width="4.5"
        height="13.4"
        rx="1.5"
        transform="rotate(12 17.45 19)"
        className="fill-gold-400"
      />
      <rect x="2" y="20" width="20" height="1.8" rx="0.9" fill="currentColor" />
    </svg>
  );
}
