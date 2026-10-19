import { ArrowPathIcon, CameraIcon, TrashIcon } from '@heroicons/react/24/outline';
import type { Image } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { ImageCropDialog } from '~/components/image-crop-dialog';
import { ImagePicker } from '~/components/image-picker';
import { imageUrl } from '~/features/image/image.data';
import { useProfileImageChange } from './profile-image.hook';
import { AVATAR_SIZE } from './profile-layout';

type ProfileAvatarProps = {
  /** `undefined` while the profile loads. */
  avatar: Image | null | undefined;
  onSaved: (avatar: Image | null) => void;
};

const RING = `group relative block rounded-full bg-white p-1 ${AVATAR_SIZE}`;

/** Hidden until the avatar is hovered or one of its buttons has the focus. */
const SHOWN_ON_HOVER = 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100';

const CHANGE_BUTTON =
  'absolute inset-1 grid cursor-pointer place-items-center rounded-full bg-black/45 text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-default';

const REMOVE_BUTTON = `absolute -top-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full border border-neutral-200 bg-white text-neutral-700 shadow-profile-button transition hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-default ${SHOWN_ON_HOVER}`;

/**
 * The large avatar of the user's own profile, in a white ring, with an online dot on its edge. On
 * hover, a camera over it picks another picture, and a button on its edge removes it.
 */
export function ProfileAvatar({ avatar, onSaved }: ProfileAvatarProps) {
  const { isSaving, pickedImageUrl, pickImage, cancelCrop, saveCrop, removeImage } =
    useProfileImageChange('avatar', onSaved);
  const avatarUrl = avatar ? imageUrl(avatar.id) : undefined;
  const hasAvatar = Boolean(avatar);
  const changeButtonClassName = isSaving
    ? `${CHANGE_BUTTON} opacity-100`
    : `${CHANGE_BUTTON} ${SHOWN_ON_HOVER}`;

  return (
    <span className={RING} aria-busy={isSaving}>
      <Avatar url={avatarUrl} className="size-full" />
      <ImagePicker label="Avatar image" onPick={pickImage}>
        {(openPicker) => (
          <button
            type="button"
            aria-label="Change avatar"
            className={changeButtonClassName}
            onClick={openPicker}
            disabled={isSaving}
          >
            {isSaving ? (
              <ArrowPathIcon className="size-7 animate-spin stroke-2" />
            ) : (
              <CameraIcon className="size-8 stroke-2" />
            )}
          </button>
        )}
      </ImagePicker>
      {hasAvatar && (
        <button
          type="button"
          aria-label="Remove avatar"
          className={REMOVE_BUTTON}
          onClick={removeImage}
          disabled={isSaving}
        >
          <TrashIcon className="size-4 stroke-2" />
        </button>
      )}
      <span className="absolute right-1.5 bottom-1.5 size-5 rounded-full border-[3px] border-white bg-profile-online @xl:right-2 @xl:bottom-2 @xl:size-6">
        <span className="sr-only">Online</span>
      </span>
      <ImageCropDialog
        imageUrl={pickedImageUrl}
        title="Crop your avatar"
        aspect={1}
        shape="round"
        onCancel={cancelCrop}
        onCrop={saveCrop}
      />
    </span>
  );
}
