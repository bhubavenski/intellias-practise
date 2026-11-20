import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CHOSEN_AREA } from '~/tests/fake-cropper';
import { ImageCropDialog } from '../image-crop-dialog';

vi.mock('react-easy-crop', () => import('~/tests/fake-cropper'));

afterEach(cleanup);

function renderCropDialog(imageUrl: string | undefined) {
  const onCancel = vi.fn();
  const onCrop = vi.fn();
  render(
    <ImageCropDialog
      imageUrl={imageUrl}
      title="Crop your avatar"
      aspect={1}
      shape="round"
      onCancel={onCancel}
      onCrop={onCrop}
    />
  );
  return { onCancel, onCrop };
}

describe('ImageCropDialog', () => {
  test('stays closed without an image', () => {
    renderCropDialog(undefined);

    expect(screen.queryByText('Crop your avatar')).toBeNull();
  });

  test('gives the chosen area of the image on Save', async () => {
    const { onCrop, onCancel } = renderCropDialog('blob:portrait');

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    expect(onCrop).toHaveBeenCalledExactlyOnceWith(CHOSEN_AREA);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('cancels on Cancel, without giving an area', async () => {
    const { onCrop, onCancel } = renderCropDialog('blob:portrait');

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCrop).not.toHaveBeenCalled();
  });

  test('cancels on Escape', async () => {
    const { onCancel } = renderCropDialog('blob:portrait');
    await screen.findByText('Crop your avatar');

    await userEvent.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledOnce();
  });

  test('zooms the image with the Zoom slider', async () => {
    renderCropDialog('blob:portrait');

    fireEvent.change(await screen.findByRole('slider', { name: 'Zoom' }), {
      target: { value: '2.5' },
    });

    screen.getByText('Zoomed 2.5×');
  });
});
