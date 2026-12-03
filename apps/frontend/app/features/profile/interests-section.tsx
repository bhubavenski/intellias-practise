import type { Tag } from '~/api/generated';
import { Chip } from '~/components/ui/chip';
import { InterestsForm } from './interests-form';
import { ProfileSection, type SectionEditing } from './profile-section';

export function InterestsSection({ interests, editing }: InterestsSectionProps) {
  const hasInterests = interests.length > 0;
  const isEditing = editing?.isEditing ?? false;
  const isHidden = !hasInterests && editing === undefined;
  const isShowingPrompt = !isEditing && !hasInterests;
  const isShowingInterests = !isEditing && hasInterests;
  const onEdit = editing?.start;

  if (isHidden) return null;

  return (
    <ProfileSection title="Interests" onEdit={onEdit}>
      {editing?.isEditing && (
        <InterestsForm saved={interests} onSaved={editing.onSaved} onCancel={editing.cancel} />
      )}
      {isShowingPrompt && (
        <p className="text-sm text-ink-700">
          Add the topics you like to read about, so that other readers know what you're into.
        </p>
      )}
      {isShowingInterests && (
        <ul className="flex flex-wrap gap-2">
          {interests.map((tag) => (
            <li key={tag.id}>
              <Chip label={tag.name} />
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}

type InterestsSectionProps = {
  interests: Tag[];
  /** Makes the section editable, as on the user's own profile. */
  editing?: SectionEditing<Tag[]>;
};
