import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Image } from '~/api/generated';
import { notify } from '~/components/notify';
import { cropImage, loadImage } from '~/features/image/crop-image';
import { uploadImageFile } from '~/features/image/image.data';
import { CHOSEN_AREA, PICKED_IMAGE_URL } from '~/tests/fake-cropper';
import { ProfileAvatar } from '../profile-avatar';
import { saveProfileImage } from '../profile.data';

vi.mock('react-easy-crop', () => import('~/tests/fake-cropper'));
vi.mock('~/features/auth/auth.data');
vi.mock('~/components/notify');
vi.mock('~/features/image/crop-image');
vi.mock('../profile.data');
vi.mock('~/features/image/image.data', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/features/image/image.data')>()),
  uploadImageFile: vi.fn(),
}));

const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
const croppedPortrait = new File(['jpeg bytes'], 'avatar.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue(PICKED_IMAGE_URL);
  vi.mocked(loadImage).mockReturnValue(okAsync(document.createElement('img')));
  vi.mocked(cropImage).mockReturnValue(okAsync(croppedPortrait));
  vi.mocked(uploadImageFile).mockReturnValue(okAsync(portrait));
  vi.mocked(saveProfileImage).mockReturnValue(okAsync(portrait));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function makePhoto() {
  return new File(['jpeg bytes'], 'portrait.jpg', { type: 'image/jpeg' });
}

function renderProfileAvatar(avatar: Image | null = null) {
  const onSaved = vi.fn();
  const { container } = render(<ProfileAvatar avatar={avatar} onSaved={onSaved} />);
  return { container, onSaved };
}

async function pickAvatar(file = makePhoto()) {
  await userEvent.upload(screen.getByLabelText('Avatar image'), file);
}

async function pickAndCropAvatar(file = makePhoto()) {
  await pickAvatar(file);
  await screen.findByText('Crop your avatar');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
}

describe('ProfileAvatar', () => {
  test("shows the user's avatar from the API", () => {
    const { container } = renderProfileAvatar(portrait);

    const image = container.querySelector('img');
    expect(image?.getAttribute('src')).toBe(`http://localhost:3000/images/${portrait.id}`);
  });

  test('opens the file picker from the Change avatar button', async () => {
    const openFilePicker = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderProfileAvatar();

    await userEvent.click(screen.getByRole('button', { name: 'Change avatar' }));

    expect(openFilePicker).toHaveBeenCalledOnce();
  });

  test('uploads the chosen area of the picked file and makes it the avatar', async () => {
    const { onSaved } = renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(portrait));
    expect(cropImage).toHaveBeenCalledExactlyOnceWith(PICKED_IMAGE_URL, CHOSEN_AREA, 'avatar.jpg');
    expect(uploadImageFile).toHaveBeenCalledExactlyOnceWith(croppedPortrait);
    expect(saveProfileImage).toHaveBeenCalledExactlyOnceWith('avatar', portrait.id);
    expect(screen.queryByText('Crop your avatar')).toBeNull();
  });

  test('uploads nothing when the crop is cancelled, and frees the picked file', async () => {
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL');
    renderProfileAvatar();
    await pickAvatar();

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByText('Crop your avatar')).toBeNull());
    expect(revokeObjectUrl).toHaveBeenCalledWith(PICKED_IMAGE_URL);
    expect(uploadImageFile).not.toHaveBeenCalled();
  });

  test("tells the user that a picked file can't be read, without asking to crop it", async () => {
    vi.mocked(loadImage).mockReturnValue(errAsync({ type: 'UNREADABLE_IMAGE' }));
    renderProfileAvatar();

    await pickAvatar();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith(
        "The image can't be read. Choose another one."
      )
    );
    expect(screen.queryByText('Crop your avatar')).toBeNull();
  });

  test('turns the Change avatar button off while the crop uploads', async () => {
    vi.mocked(saveProfileImage).mockReturnValue(new ResultAsync(new Promise(() => {})));
    renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Change avatar' }).hasAttribute('disabled')).toBe(true)
    );
  });

  test('tells the user to choose a smaller image for a crop over 5 MB, without uploading it', async () => {
    const hugeCrop = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'avatar.jpg');
    vi.mocked(cropImage).mockReturnValue(okAsync(hugeCrop));
    const { onSaved } = renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith('Choose an image of up to 5 MB.')
    );
    expect(uploadImageFile).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test.each([
    {
      error: { code: 'UNSUPPORTED_IMAGE_TYPE', message: 'Upload a JPEG, PNG or WebP image' },
      shown: 'Choose a JPEG, PNG or WebP image.',
    },
    {
      error: { code: 'INVALID_IMAGE', message: 'The image can not be read' },
      shown: "The image can't be read. Choose another one.",
    },
    {
      error: { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' },
      shown: 'Your session has ended. Log out and log in again to change the picture.',
    },
  ] as const)('shows "$shown" when the upload answers $error.code', async ({ error, shown }) => {
    vi.mocked(uploadImageFile).mockReturnValue(errAsync(error));
    const { onSaved } = renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() => expect(notify.error).toHaveBeenCalledExactlyOnceWith(shown));
    expect(saveProfileImage).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test('tells the user to try again later when saving the avatar answers IMAGE_SERVICE_UNAVAILABLE', async () => {
    vi.mocked(saveProfileImage).mockReturnValue(
      errAsync({
        code: 'IMAGE_SERVICE_UNAVAILABLE',
        message: 'The images cannot be checked right now. Try again later.',
      })
    );
    const { onSaved } = renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith(
        "The picture can't be saved right now. Try again in a minute."
      )
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("shows that the server can't be reached when the network fails", async () => {
    vi.mocked(uploadImageFile).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
    renderProfileAvatar();

    await pickAndCropAvatar();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith(
        "Can't reach the server. Check your connection."
      )
    );
  });

  test('removes the avatar with Remove avatar', async () => {
    vi.mocked(saveProfileImage).mockReturnValue(okAsync(null));
    const { onSaved } = renderProfileAvatar(portrait);

    await userEvent.click(screen.getByRole('button', { name: 'Remove avatar' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(null));
    expect(saveProfileImage).toHaveBeenCalledExactlyOnceWith('avatar', null);
  });

  test('has no Remove avatar button without an avatar', () => {
    renderProfileAvatar(null);

    expect(screen.queryByRole('button', { name: 'Remove avatar' })).toBeNull();
  });
});
