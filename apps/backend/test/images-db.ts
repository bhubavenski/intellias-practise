import { randomUUID } from 'node:crypto';
import { imageRepo } from '../src/features/image/image.repo.ts';
import type { StoredImage } from '../src/features/image/image.schemas.ts';

/** An image's row, without a file, for the tests that only need a cover to point to. */
export async function insertImageRow(ownerId: number): Promise<StoredImage> {
  const image = { id: randomUUID(), ownerId, width: 1600, height: 900, sizeBytes: 120_000 };
  (await imageRepo.create(image))._unsafeUnwrap();
  return image;
}
