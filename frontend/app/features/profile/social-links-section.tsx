import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import type { SocialLinks } from '~/api/generated';
import { ProfileSection, type SectionEditing } from './profile-section';
import { SocialLinksForm } from './social-links-form';

type SocialLinksSectionProps = {
  links: SocialLinks;
  /** Makes the section editable, as on the user's own profile. */
  editing?: SectionEditing<SocialLinks>;
};

const PLATFORMS: { platform: keyof SocialLinks; label: string }[] = [
  { platform: 'linkedin', label: 'LinkedIn' },
  { platform: 'x', label: 'X' },
];

export function SocialLinksSection({ links, editing }: SocialLinksSectionProps) {
  const shownLinks = linksToShow();
  const hasLinks = shownLinks.length > 0;
  const isEditing = editing?.isEditing ?? false;
  const isHidden = !hasLinks && editing === undefined;
  const isShowingPrompt = !isEditing && !hasLinks;
  const isShowingLinks = !isEditing && hasLinks;
  const onEdit = editing?.start;

  if (isHidden) return null;

  return (
    <ProfileSection title="Social links" onEdit={onEdit}>
      {editing?.isEditing && (
        <SocialLinksForm saved={links} onSaved={editing.onSaved} onCancel={editing.cancel} />
      )}
      {isShowingPrompt && (
        <p className="text-sm text-ink-700">
          Add your profiles on LinkedIn and X, so that other readers can find you there.
        </p>
      )}
      {isShowingLinks && (
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          {shownLinks.map(({ label, url }) => (
            <li key={label}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-950 underline-offset-4 hover:underline"
              >
                {label}
                <ArrowTopRightOnSquareIcon className="size-4 text-ink-400" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );

  function linksToShow() {
    return PLATFORMS.flatMap(({ platform, label }) => {
      const url = links[platform];
      return url === null ? [] : [{ label, url }];
    });
  }
}
