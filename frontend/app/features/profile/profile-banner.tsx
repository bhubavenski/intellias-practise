import type { Image } from '~/api/generated';
import { ImageCropDialog } from '~/components/image-crop-dialog';
import { imageUrl } from '~/features/image/image.data';
import { ProfileBannerActions } from './profile-banner-actions';
import { ProfileBannerArt } from './profile-banner-art';
import { useProfileImageChange } from './profile-image.hook';
import { BANNER_SHAPE } from './profile-layout';

type ProfileBannerProps = {
  caption: string;
  /** `undefined` while the profile loads. */
  cover: Image | null | undefined;
  onCoverSaved: (cover: Image | null) => void;
};

const BANNER = `relative overflow-hidden ${BANNER_SHAPE}`;

/**
 * The banner is about 6:1 on a wide screen and 2.5:1 on a phone, and shows the middle of the cover
 * on both: 4:1 keeps most of it in view on either.
 */
const COVER_ASPECT = 4;

/** The cover of the user's own profile: their picture, or the default art without one. */
export function ProfileBanner({ caption, cover, onCoverSaved }: ProfileBannerProps) {
  const { isSaving, pickedImageUrl, pickImage, cancelCrop, saveCrop, removeImage } =
    useProfileImageChange('cover', onCoverSaved);
  const coverUrl = cover ? imageUrl(cover.id) : undefined;
  const hasCover = Boolean(cover);

  return (
    <div className={BANNER} aria-busy={isSaving}>
      {coverUrl ? (
        <img src={coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <ProfileBannerArt caption={caption} />
      )}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-[21px]">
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
    </div>
  );
}
