import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import type { SocialLinks } from '~/api/generated';
import { ProfileSection } from './profile-section';
import { SocialLinksForm } from './social-links-form';
import { useSocialLinksEditor } from './social-links-editor.hook';

type SocialLinksSectionProps = {
  links: SocialLinks;
  /**
   * Makes the section editable, as on the user's own profile. It gets the links as the API stored
   * them.
   */
  onSaved?: (links: SocialLinks) => void;
};

const PLATFORMS: { platform: keyof SocialLinks; label: string }[] = [
  { platform: 'linkedin', label: 'LinkedIn' },
  { platform: 'x', label: 'X' },
];

export function SocialLinksSection({ links, onSaved }: SocialLinksSectionProps) {
  const editor = useSocialLinksEditor(links, onSaved);
  const shownLinks = linksToShow();
  const hasLinks = shownLinks.length > 0;
  const isEditable = onSaved !== undefined;
  const isHidden = !hasLinks && !isEditable;
  const isShowingPrompt = !editor.isEditing && !hasLinks;
  const isShowingLinks = !editor.isEditing && hasLinks;
  const onEdit = isEditable && !editor.isEditing ? editor.startEditing : undefined;

  if (isHidden) return null;

  return (
    <ProfileSection title="Social links" onEdit={onEdit}>
      {editor.isEditing && (
        <SocialLinksForm form={editor.form} onSubmit={editor.onSubmit} onCancel={editor.cancel} />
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
