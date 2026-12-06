// @vitest-environment node
// Node's own File, which its Request can read back from a form; jsdom's isn't one to it.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import { imageUrl, uploadImageFile } from '../image.data';

// The client builds the API's address from the page's origin when it loads, and Node has no page
vi.hoisted(() => {
  vi.stubGlobal('location', new URL('http://localhost:3000/'));
});

const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

describe('uploadImageFile', () => {
  test('sends POST /images with the file in the image field of a form, and the access token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(201, { image: portrait }));
    const file = new File(['jpeg bytes'], 'portrait.jpg', { type: 'image/jpeg' });

    await uploadImageFile(file);

    const request = fetch.mock.calls[0]![0] as Request;
    const form = await request.formData();
    const sent = form.get('image') as File;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
      name: sent.name,
      content: await sent.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/images',
      method: 'POST',
      authorization: 'Bearer access-token',
      name: 'portrait.jpg',
      content: 'jpeg bytes',
    });
  });

  test('returns the stored image, for 201', async () => {
    fetchAnswering(jsonResponse(201, { image: portrait }));

    const result = await uploadImageFile(new File(['png bytes'], 'portrait.png'));

    expect(result._unsafeUnwrap()).toEqual(portrait);
  });

  test('returns the error body of a 415', async () => {
    const unsupported = { code: 'UNSUPPORTED_IMAGE_TYPE', message: 'Upload a JPEG, PNG or WebP image' };
    fetchAnswering(jsonResponse(415, unsupported));

    const result = await uploadImageFile(new File(['GIF89a'], 'portrait.gif'));

    expect(result._unsafeUnwrapErr()).toEqual(unsupported);
  });
});

describe('imageUrl', () => {
  test("is the API's address of the image's file", () => {
    expect(imageUrl(portrait.id)).toBe(`/api/images/${portrait.id}`);
  });
});
