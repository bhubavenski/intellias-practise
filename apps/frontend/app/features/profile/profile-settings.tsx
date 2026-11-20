import { DeleteAccountForm } from './delete-account-form';
import { ProfileSections, type ProfileSectionsProps } from './profile-sections';

export type ProfileSettingsProps = {
  profileState: ProfileSectionsProps['profileState'];
  onSaved: NonNullable<ProfileSectionsProps['onSaved']>;
};

/** The user's own profile sections to edit, and deleting the account. */
export function ProfileSettings({ profileState, onSaved }: ProfileSettingsProps) {
  return (
    <div className="flex flex-col gap-6">
      <ProfileSections profileState={profileState} onSaved={onSaved} />
      <DeleteAccountForm />
    </div>
  );
}
