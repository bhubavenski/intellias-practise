export function MatchesHeading({ id, title }: MatchesHeadingProps) {
  return (
    <h2 id={id} className="border-b border-neutral-200 pb-3 text-sm font-semibold text-neutral-900">
      {title}
    </h2>
  );
}

type MatchesHeadingProps = { id: string; title: string };
