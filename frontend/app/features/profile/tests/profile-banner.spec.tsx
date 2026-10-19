import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Image } from '~/api/generated';
import { cropImage, loadImage } from '~/features/image/crop-image';
import { uploadImageFile } from '~/features/image/image.data';
import { CHOSEN_AREA, PICKED_IMAGE_URL } from '~/tests/fake-cropper';
import { ProfileBanner } from '../profile-banner';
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

const shelfPhoto = { id: '7d3c1e2a-1b4f-4c8e-9a6d-5e2f3b4c5d6e', width: 2048, height: 512 };

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue(PICKED_IMAGE_URL);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderProfileBanner(cover: Image | null) {
  const onCoverSaved = vi.fn();
  const { container } = render(
    <ProfileBanner caption="Reader" cover={cover} onCoverSaved={onCoverSaved} />
  );
  return { container, onCoverSaved };
}

describe('ProfileBanner', () => {
  test("shows the user's cover instead of the art and its caption", () => {
    const { container } = renderProfileBanner(shelfPhoto);

    const image = container.querySelector('img');
    expect(image?.getAttribute('src')).toBe(`http://localhost:3000/images/${shelfPhoto.id}`);
    expect(screen.queryByText('Reader')).toBeNull();
  });

  test('shows the art with its caption for a user without a cover', () => {
    const { container } = renderProfileBanner(null);

    expect(container.querySelector('img')).toBeNull();
    screen.getByText('Reader');
  });

  test('uploads the chosen area of the file picked from Change cover, and makes it the cover', async () => {
    const croppedShelf = new File(['jpeg bytes'], 'cover.jpg', { type: 'image/jpeg' });
    vi.mocked(loadImage).mockReturnValue(okAsync(document.createElement('img')));
    vi.mocked(cropImage).mockReturnValue(okAsync(croppedShelf));
    vi.mocked(uploadImageFile).mockReturnValue(okAsync(shelfPhoto));
    vi.mocked(saveProfileImage).mockReturnValue(okAsync(shelfPhoto));
    const { onCoverSaved } = renderProfileBanner(null);

    await userEvent.upload(screen.getByLabelText('Cover image'), new File(['jpeg'], 'shelf.jpg', { type: 'image/jpeg' }));
    await screen.findByText('Crop your cover');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onCoverSaved).toHaveBeenCalledExactlyOnceWith(shelfPhoto));
    expect(cropImage).toHaveBeenCalledExactlyOnceWith(PICKED_IMAGE_URL, CHOSEN_AREA, 'cover.jpg');
    expect(uploadImageFile).toHaveBeenCalledExactlyOnceWith(croppedShelf);
    expect(saveProfileImage).toHaveBeenCalledExactlyOnceWith('cover', shelfPhoto.id);
  });

  test('removes the cover with Remove cover', async () => {
    vi.mocked(saveProfileImage).mockReturnValue(okAsync(null));
    const { onCoverSaved } = renderProfileBanner(shelfPhoto);

    await userEvent.click(screen.getByRole('button', { name: 'Remove cover' }));

    await waitFor(() => expect(onCoverSaved).toHaveBeenCalledExactlyOnceWith(null));
    expect(saveProfileImage).toHaveBeenCalledExactlyOnceWith('cover', null);
  });

  test('has no Remove cover button without a cover', () => {
    renderProfileBanner(null);

    expect(screen.queryByRole('button', { name: 'Remove cover' })).toBeNull();
  });

  test.todo("searches the user's profile on Search");
  test.todo('shares the profile on Share');
  test.todo('lists more actions on the profile on More');
});
