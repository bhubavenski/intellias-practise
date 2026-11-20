import type { Image } from '~/api/generated';
import { ImageCropDialog } from '~/components/image-crop-dialog';
import { ProfileBannerActions } from './profile-banner-actions';
import { ProfileCover } from './profile-cover';
import { useProfileImageChange } from './profile-image.hook';

type ProfileBannerProps = {
  /** `undefined` while the profile loads. */
  cover: Image | null | undefined;
  onCoverSaved: (cover: Image | null) => void;
};

/**
 * The banner is about 6:1 on a wide screen and 2.5:1 on a phone, and shows the middle of the cover
 * on both: 4:1 keeps most of it in view on either.
 */
const COVER_ASPECT = 4;

/** The cover of the user's own profile, with buttons to change and remove it. */
export function ProfileBanner({ cover, onCoverSaved }: ProfileBannerProps) {
  const { isSaving, pickedImageUrl, pickImage, cancelCrop, saveCrop, removeImage } =
    useProfileImageChange('cover', onCoverSaved);
  const hasCover = Boolean(cover);

  return (
    <ProfileCover cover={cover}>
      <div aria-busy={isSaving} className="absolute top-3 right-3 sm:top-5 sm:right-[21px]">
        <ProfileBannerActions
          hasCover={hasCover}
          isSavingCover={isSaving}
          onCoverPick={pickImage}
          onCoverRemove={removeImage}
        />
      </div>
      <ImageCropDialog
        imageUrl={pickedImageUrl}
        title="Crop your cover"
        aspect={COVER_ASPECT}
        shape="rect"
        onCancel={cancelCrop}
        onCrop={saveCrop}
      />
    </ProfileCover>
  );
}
