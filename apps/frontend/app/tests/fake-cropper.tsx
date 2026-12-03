import { useEffect } from 'react';
import type { CropperProps } from 'react-easy-crop';

/** What a test's `URL.createObjectURL` answers for the picked file. */
export const PICKED_IMAGE_URL = 'blob:picked-image';

/** The area that `FakeCropper` reports as chosen, in the image's pixels. */
export const CHOSEN_AREA = { x: 40, y: 20, width: 600, height: 600 };

/**
 * Stands in for react-easy-crop's Cropper, which needs a loaded image and a laid-out page that
 * jsdom doesn't have. It reports `CHOSEN_AREA` once, and shows its zoom. A test file uses it with
 * `vi.mock('react-easy-crop', () => import('~/tests/fake-cropper'))`.
 */
export default function FakeCropper({ zoom, onCropComplete }: Partial<CropperProps>) {
  useEffect(() => onCropComplete?.(CHOSEN_AREA, CHOSEN_AREA), []);

  return <p>Zoomed {zoom}×</p>;
}
