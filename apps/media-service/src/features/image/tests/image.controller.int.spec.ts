import sharp from 'sharp';
import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { createTestAccessToken } from '../../../../test/access-token.ts';
import { createFakeObjectStorage } from '../../../../test/fake-object-storage.ts';
import { makeImageFile } from '../../../../test/images.ts';
import { imageRepo } from '../../../../test/repos.ts';
import { createApp } from '../../../create-app.ts';
import { createImageService } from '../image.service.ts';

let app: ReturnType<ReturnType<typeof createApp>['callback']>;

beforeEach(() => {
  const imageService = createImageService({ imageRepo, objectStorage: createFakeObjectStorage() });
  app = createApp({ imageService }).callback();
});

function uploadImage(file: Buffer) {
  return request(app)
    .post('/images')
    .set('Authorization', `Bearer ${createTestAccessToken(7)}`)
    .attach('image', file, 'cover.png');
}

test('stores an uploaded PNG, and GET /images/:imageId answers it as a WebP', async () => {
  const uploaded = await uploadImage(await makeImageFile(800, 600, 'png'));

  const file = await request(app).get(`/images/${uploaded.body.image.id}`).buffer(true);

  expect(uploaded.status).toBe(201);
  expect(uploaded.body.image).toEqual({ id: expect.any(String), width: 800, height: 600 });
  expect(file.status).toBe(200);
  expect(await sharp(file.body).metadata()).toMatchObject({ format: 'webp', width: 800 });
});

test("answers 415 UNSUPPORTED_IMAGE_TYPE for a GIF, whatever the file's name says", async () => {
  const response = await uploadImage(await makeImageFile(80, 60, 'gif'));

  expect(response.status).toBe(415);
  expect(response.body.code).toBe('UNSUPPORTED_IMAGE_TYPE');
});
