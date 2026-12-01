import sharp from 'sharp';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** The longer side of a stored image, at most. */
const MAX_SIDE = 2048;

export const STORED_TYPE = 'image/webp';

export function isAcceptedType(mimeType: string): boolean {
  return ACCEPTED_TYPES.has(mimeType);
}

export function objectKeyOf(id: string): string {
  return `${id}.webp`;
}

/** `undefined` when sharp can't decode the file, e.g. a JPEG cut short. */
export async function toStoredImage(
  file: Buffer
): Promise<{ data: Buffer; width: number; height: number } | undefined> {
  try {
    const { data, info } = await sharp(file)
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return undefined;
  }
}
