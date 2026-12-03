import { randomUUID } from 'node:crypto';
import type { OwnedImage } from '../src/features/image/image.schemas.ts';
import { imageRepo } from './repos.ts';

/** core-service's copy of an image, for the tests that only need a cover to point to. */
export async function insertImageRow(ownerId: number): Promise<OwnedImage> {
  const image = { id: randomUUID(), ownerId, width: 1600, height: 900 };
  (await imageRepo.create(image))._unsafeUnwrap();
  return image;
}
