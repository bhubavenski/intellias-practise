import { BaseRepo } from '../../lib/repo/index.ts';
import type { StoredImage } from './image.schemas.ts';

class ImageRepo extends BaseRepo<'image'> {
  constructor() {
    super('image');
  }

  create(image: StoredImage) {
    return this.write(async () => {
      await this.db.insertInto('image').values(image).execute();
    });
  }

  findById(id: string) {
    return this.read<StoredImage | undefined>(() =>
      this.db
        .selectFrom('image')
        .select(['id', 'ownerId', 'width', 'height', 'sizeBytes'])
        .where('id', '=', id)
        .executeTakeFirst()
    );
  }

  /** `IN_USE` while a post or a user shows the image. */
  delete(id: string) {
    return this.remove(async () => {
      await this.db.deleteFrom('image').where('id', '=', id).execute();
    });
  }
}

export const imageRepo = new ImageRepo();
