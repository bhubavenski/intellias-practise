import { useState } from 'react';
import type { Profile } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import { InterestsSection } from './interests-section';
import type { SectionEditing } from './profile-section';
import type { ProfileSectionName, ProfileState } from './profile.hook';
import { SocialLinksSection } from './social-links-section';

export type ProfileSectionsProps = {
  profileState: ProfileState;
  /**
   * Makes the sections editable, as on the user's own profile. It gets a section as the API stored
   * it.
   */
  onSaved?: <K extends ProfileSectionName>(section: K, saved: Profile[K]) => void;
};

export function ProfileSections({ profileState, onSaved }: ProfileSectionsProps) {
  const [editedSection, setEditedSection] = useState<ProfileSectionName>();
  const interestsEditing = editingOf('interests');
  const socialLinksEditing = editingOf('socialLinks');

  switch (profileState.status) {
    case 'loading':
      return (
        <div className="h-28 animate-pulse rounded-3xl bg-white/70 shadow-card">
          <p className="sr-only">Loading the profile…</p>
        </div>
      );
    case 'failed':
      return <ErrorAlert>{profileState.message}</ErrorAlert>;
    case 'not-found':
      return null;
    case 'loaded':
      return (
        <>
          <InterestsSection interests={profileState.profile.interests} editing={interestsEditing} />
          <SocialLinksSection
            links={profileState.profile.socialLinks}
            editing={socialLinksEditing}
          />
        </>
      );
    default: {
      const unhandled: never = profileState;
      throw new Error('Unhandled profile state', { cause: unhandled });
    }
  }

  function editingOf<K extends ProfileSectionName>(
    section: K
  ): SectionEditing<Profile[K]> | undefined {
    if (onSaved === undefined) return undefined;

    const editing: SectionEditing<Profile[K]> = {
      isEditing: editedSection === section,
      cancel: stopEditing,
      onSaved: (saved) => {
        onSaved(section, saved);
        stopEditing();
      },
    };
    if (editedSection === undefined) {
      editing.start = () => setEditedSection(section);
    }
    return editing;
  }

  function stopEditing() {
    setEditedSection(undefined);
  }
}
