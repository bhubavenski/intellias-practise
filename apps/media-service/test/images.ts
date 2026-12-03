import sharp from 'sharp';

/** A plain-colored image of this size and format, as a user's file would be. */
export function makeImageFile(width: number, height: number, format: ImageFormat = 'jpeg') {
  return sharp({ create: { width, height, channels: 3, background: '#c8a24a' } })
    .toFormat(format)
    .toBuffer();
}

/** A JPEG whose EXIF says to turn it 90° clockwise, as a phone saves a photo taken upright. */
export function makeSidewaysPhoto(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: '#c8a24a' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}

/** A JPEG with EXIF data, such as the camera's owner. */
export function makePhotoWithExif() {
  return sharp({ create: { width: 40, height: 30, channels: 3, background: '#c8a24a' } })
    .withExif({ IFD0: { Copyright: 'Ivan Petrov', Artist: 'Ivan Petrov' } })
    .jpeg()
    .toBuffer();
}

type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif';
