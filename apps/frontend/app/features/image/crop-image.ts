import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import type { Area } from 'react-easy-crop';

/** The API's longest side: a larger crop would only be shrunk there. */
const MAX_SIDE = 2048;

const JPEG_QUALITY = 0.92;

const UNREADABLE_IMAGE: UnreadableImage = { type: 'UNREADABLE_IMAGE' };

export function loadImage(url: string): ResultAsync<HTMLImageElement, UnreadableImage> {
  const loading = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
  return ResultAsync.fromPromise(loading, () => UNREADABLE_IMAGE);
}

/**
 * The `area` of the image at `url`, in pixels, as a JPEG file. Transparent pixels turn white, since
 * JPEG has no transparency.
 */
export function cropImage(
  url: string,
  area: Area,
  fileName: string
): ResultAsync<File, UnreadableImage> {
  return loadImage(url).andThen((image) => {
    const scale = Math.min(1, MAX_SIDE / Math.max(area.width, area.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const context = canvas.getContext('2d');
    if (context === null) return errAsync(UNREADABLE_IMAGE);

    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height
    );
    return toJpegFile(canvas, fileName);
  });
}

function toJpegFile(
  canvas: HTMLCanvasElement,
  fileName: string
): ResultAsync<File, UnreadableImage> {
  const encoding = new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  );
  return ResultAsync.fromSafePromise(encoding).andThen((blob) =>
    blob === null
      ? errAsync(UNREADABLE_IMAGE)
      : okAsync(new File([blob], fileName, { type: 'image/jpeg' }))
  );
}

/** The browser couldn't decode the file as an image, or draw it. */
export type UnreadableImage = { type: 'UNREADABLE_IMAGE' };
