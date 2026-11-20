import type { Author } from '~/api/generated';
import { ProfileSection } from './profile-section';

type FollowedAuthorsSectionProps = { authors: Author[] };

export function FollowedAuthorsSection({ authors }: FollowedAuthorsSectionProps) {
  const shownAuthors = authors.map((author) => ({
    id: author.id,
    name: author.name,
    knownFor: author.topWork === null ? undefined : `Known for ${author.topWork}`,
  }));

  if (authors.length === 0) return null;

  return (
    <ProfileSection title="Followed authors">
      <ul className="flex flex-col gap-3">
        {shownAuthors.map(({ id, name, knownFor }) => (
          <li key={id}>
            <p className="text-sm font-medium text-ink-950">{name}</p>
            {knownFor && <p className="text-sm text-ink-700">{knownFor}</p>}
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}
