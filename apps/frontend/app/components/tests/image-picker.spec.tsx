import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ImagePicker } from '../image-picker';

afterEach(cleanup);

function renderImagePicker(onPick: (file: File) => void) {
  render(
    <ImagePicker label="Cover image" onPick={onPick}>
      {(openPicker) => (
        <button type="button" onClick={openPicker}>
          Change cover
        </button>
      )}
    </ImagePicker>
  );
}

function makePhoto(name = 'shelf.jpg') {
  return new File(['jpeg bytes'], name, { type: 'image/jpeg' });
}

describe('ImagePicker', () => {
  test("opens the file picker from the caller's control", async () => {
    const openFilePicker = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderImagePicker(vi.fn());

    await userEvent.click(screen.getByRole('button', { name: 'Change cover' }));

    expect(openFilePicker).toHaveBeenCalledOnce();
  });

  test('offers only JPEG, PNG and WebP files', () => {
    renderImagePicker(vi.fn());

    const input = screen.getByLabelText('Cover image');
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
  });

  test('passes the picked file to onPick', async () => {
    const onPick = vi.fn();
    const photo = makePhoto();
    renderImagePicker(onPick);

    await userEvent.upload(screen.getByLabelText('Cover image'), photo);

    expect(onPick).toHaveBeenCalledExactlyOnceWith(photo);
  });

  test('passes the same file again when it is picked twice in a row', async () => {
    const onPick = vi.fn();
    const photo = makePhoto();
    renderImagePicker(onPick);

    await userEvent.upload(screen.getByLabelText('Cover image'), photo);
    await userEvent.upload(screen.getByLabelText('Cover image'), photo);

    expect(onPick).toHaveBeenCalledTimes(2);
  });
});
