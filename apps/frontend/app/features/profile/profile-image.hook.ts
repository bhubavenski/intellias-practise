import type { ResultAsync } from 'neverthrow';
import { useEffect, useState } from 'react';
import type { Area } from 'react-easy-crop';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  Image,
  RefreshError,
  ReplaceAvatarError,
  ReplaceCoverError,
  UploadImageError,
} from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { cropImage, loadImage, type UnreadableImage } from '~/features/image/crop-image';
import { uploadImageFile } from '~/features/image/image.data';
import { saveProfileImage, type ProfileImageSlot } from './profile.data';

/** The API's limit, checked here first so that a large crop isn't sent only to be refused. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const TOO_LARGE = 'Choose an image of up to 5 MB.';
const UNSUPPORTED = 'Choose a JPEG, PNG or WebP image.';
const UNREADABLE = "The image can't be read. Choose another one.";
const SESSION_ENDED = 'Your session has ended. Log out and log in again to change the picture.';
const IMAGES_UNAVAILABLE = "The picture can't be saved right now. Try again in a minute.";

/**
 * Changes the user's avatar or cover: a picked file is cropped in a dialog while `pickedImageUrl`
 * is set, then uploaded and made the image.
 */
export function useProfileImageChange(
  slot: ProfileImageSlot,
  onSaved: (image: Image | null) => void
) {
  const [isSaving, setIsSaving] = useState(false);
  const [pickedImageUrl, setPickedImageUrl] = useState<string>();

  useEffect(() => forgetPickedImage(pickedImageUrl), [pickedImageUrl]);

  return { isSaving, pickedImageUrl, pickImage, cancelCrop, saveCrop, removeImage };

  async function pickImage(file: File) {
    const url = URL.createObjectURL(file);
    const loaded = await loadImage(url);
    if (loaded.isErr()) {
      URL.revokeObjectURL(url);
      notify.error(changeErrorMessage(loaded.error));
      return;
    }

    setPickedImageUrl(url);
  }

  function cancelCrop() {
    setPickedImageUrl(undefined);
  }

  async function saveCrop(area: Area) {
    if (pickedImageUrl === undefined) return;

    const cropped = await cropImage(pickedImageUrl, area, `${slot}.jpg`);
    setPickedImageUrl(undefined);
    if (cropped.isErr()) {
      notify.error(changeErrorMessage(cropped.error));
      return;
    }

    if (cropped.value.size > MAX_IMAGE_BYTES) {
      notify.error(TOO_LARGE);
      return;
    }

    await save(
      withFreshAccessToken(() => uploadImageFile(cropped.value)).andThen((image) =>
        withFreshAccessToken(() => saveProfileImage(slot, image.id))
      )
    );
  }

  async function removeImage() {
    await save(withFreshAccessToken(() => saveProfileImage(slot, null)));
  }

  async function save(saving: ResultAsync<Image | null, ChangeError>) {
    setIsSaving(true);
    const result = await saving;
    setIsSaving(false);

    result.match(onSaved, (error) => notify.error(changeErrorMessage(error)));
  }
}

/** The object URL of a picked image holds its file in memory until it's revoked. */
function forgetPickedImage(url: string | undefined) {
  return () => {
    if (url !== undefined) URL.revokeObjectURL(url);
  };
}

function changeErrorMessage(error: ChangeError): string {
  if ('type' in error) {
    return error.type === 'UNREADABLE_IMAGE' ? UNREADABLE : callErrorMessage(error);
  }

  switch (error.code) {
    case 'IMAGE_TOO_LARGE':
      return TOO_LARGE;
    case 'UNSUPPORTED_IMAGE_TYPE':
      return UNSUPPORTED;
    case 'INVALID_IMAGE':
      return UNREADABLE;
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'IMAGE_SERVICE_UNAVAILABLE':
      return IMAGES_UNAVAILABLE;
    case 'MISSING_IMAGE':
    case 'UNKNOWN_IMAGE':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

type ChangeError =
  | UnreadableImage
  | UploadImageError
  | ReplaceAvatarError
  | ReplaceCoverError
  | RefreshError
  | CallError;
