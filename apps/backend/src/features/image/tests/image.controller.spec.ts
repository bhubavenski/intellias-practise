import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import { Readable } from 'node:stream';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import { MAX_IMAGE_BYTES } from '../image.schemas.ts';
import type { ImageService } from '../image.service.ts';

const image = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 1600, height: 900 };
const accessToken = createAccessToken(7, CONFIG.JWT_PRIVATE_KEY);

let imageService: Mocked<ImageService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  imageService = {
    uploadImage: vi.fn(async () => ok(image)),
    getOwnImageBy: vi.fn(),
    deleteImage: vi.fn(),
    getImageFileBy: vi.fn(async () =>
      ok({ body: Readable.from(Buffer.from('webp bytes')), contentType: 'image/webp', size: 10 })
    ),
  };
  app = createApp({ imageService }).callback();
});

function uploadFile(field: string, file: Buffer) {
  return request(app)
    .post('/images')
    .set('Authorization', `Bearer ${accessToken}`)
    .attach(field, file, 'cover.jpg');
}

describe('POST /images', () => {
  test("answers 201 with the image that the service stored from the file's bytes", async () => {
    const file = Buffer.from('jpeg bytes');

    const response = await uploadFile('image', file);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ image });
    expect(imageService.uploadImage).toHaveBeenCalledExactlyOnceWith(7, file);
  });

  test('answers 400 MISSING_IMAGE for a body without a file, without uploading', async () => {
    const response = await request(app)
      .post('/images')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ image: 'not a file' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('MISSING_IMAGE');
    expect(imageService.uploadImage).not.toHaveBeenCalled();
  });

  test('answers 400 MISSING_IMAGE for a file in another field than image', async () => {
    const response = await uploadFile('cover', Buffer.from('jpeg bytes'));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('MISSING_IMAGE');
  });

  test('answers 413 IMAGE_TOO_LARGE for a file 1 byte over 5 MB, without uploading', async () => {
    const response = await uploadFile('image', Buffer.alloc(MAX_IMAGE_BYTES + 1));

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ code: 'IMAGE_TOO_LARGE', message: 'The image is over 5 MB' });
    expect(imageService.uploadImage).not.toHaveBeenCalled();
  });

  test('takes a file of exactly 5 MB', async () => {
    const response = await uploadFile('image', Buffer.alloc(MAX_IMAGE_BYTES));

    expect(response.status).toBe(201);
  });

  test.each([
    { error: 'UNSUPPORTED_IMAGE_TYPE', status: 415 },
    { error: 'INVALID_IMAGE', status: 400 },
  ] as const)('answers $status $error when the service returns it', async ({ error, status }) => {
    imageService.uploadImage.mockImplementation(async () => err({ type: error }));

    const response = await uploadFile('image', Buffer.from('bytes'));

    expect(response.status).toBe(status);
    expect(response.body.code).toBe(error);
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    imageService.uploadImage.mockImplementation(async () => err({ type: 'OWNER_NOT_FOUND' }));

    const response = await uploadFile('image', Buffer.from('bytes'));

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('INVALID_ACCESS_TOKEN');
  });

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without uploading', async () => {
    const response = await request(app)
      .post('/images')
      .attach('image', Buffer.from('bytes'), 'cover.jpg');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(imageService.uploadImage).not.toHaveBeenCalled();
  });
});

describe('GET /images/:id', () => {
  test('answers the file without a token, cached for good', async () => {
    const response = await request(app).get(`/images/${image.id}`).buffer(true);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('image/webp');
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(Buffer.from(response.body).toString()).toBe('webp bytes');
    expect(imageService.getImageFileBy).toHaveBeenCalledExactlyOnceWith(image.id);
  });

  test('answers 404 IMAGE_NOT_FOUND for an image the service does not find', async () => {
    imageService.getImageFileBy.mockImplementation(async () => err({ type: 'IMAGE_NOT_FOUND' }));

    const response = await request(app).get(`/images/${image.id}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'IMAGE_NOT_FOUND', message: 'Image not found' });
  });

  test('answers 404 IMAGE_NOT_FOUND for an id that is not a UUID, without looking it up', async () => {
    const response = await request(app).get('/images/cover.jpg');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('IMAGE_NOT_FOUND');
    expect(imageService.getImageFileBy).not.toHaveBeenCalled();
  });
});
