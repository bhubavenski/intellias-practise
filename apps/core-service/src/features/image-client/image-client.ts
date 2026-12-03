import { getCurrentLogger, getCurrentRequestId } from '@library-community/service-lib';
import { err, ok, ResultAsync, safeTry } from 'neverthrow';
import { UNKNOWN_IMAGE, type UnknownImage } from '../image/image.errors.ts';
import type { OwnedImage } from '../image/image.schemas.ts';
import type { DeleteImageData, GetOwnImageData, GetOwnImageResponses } from './generated/index.ts';
import { IMAGE_SERVICE_UNAVAILABLE, type ImageServiceUnavailable } from './image-client.errors.ts';

const LOG_SOURCE = { file: 'image-client.ts' };

/**
 * Calls the internal routes of media-service, which apps/media-service/openapi.internal.yaml
 * describes. The id of the request being handled goes along in `X-Request-Id`, so that both
 * services log the call under one id.
 *
 * A call is `IMAGE_SERVICE_UNAVAILABLE`, logged as a warning, when media-service can't be reached,
 * doesn't answer within `settings.timeoutMs`, or answers with a 5xx. Any other answer that the call
 * doesn't expect, such as a 400, is thrown: it means that the request broke the contract.
 *
 * @example
 * const imageClient = createImageClient({ baseUrl: 'http://media-service:3000', timeoutMs: 3_000 });
 *
 * await imageClient.getOwnImageBy(imageId, 7);
 * // ok({ id: imageId, ownerId: 7, width: 1600, height: 900 }) when user 7 uploaded the image
 * // err(UNKNOWN_IMAGE) when there's no such image, or another user uploaded it
 * // err(IMAGE_SERVICE_UNAVAILABLE) when media-service takes over 3 seconds to answer
 *
 * await imageClient.deleteImage(imageId);
 * // ok(undefined), also when there's no such image
 */
export function createImageClient(settings: ImageClientSettings) {
  return {
    getOwnImageBy(
      imageId: string,
      ownerId: number
    ): ResultAsync<OwnedImage, UnknownImage | ImageServiceUnavailable> {
      const path: GetOwnImageData['url'] = '/internal/images/{imageId}';
      const url = urlOf(path, imageId);
      url.searchParams.set('ownerId', String(ownerId));

      return safeTry(async function* () {
        const response = yield* await send('GET', url);
        if (response.status === 404) {
          await response.body?.cancel();
          return err(UNKNOWN_IMAGE);
        }
        await expectStatus(response, 200);

        // The body is read under the same timeout as the answer.
        const answer = yield* await ResultAsync.fromPromise(
          response.json() as Promise<GetOwnImageResponses[200]>,
          (error) => logUnavailable('GET', url, { error })
        );
        return ok(answer.image);
      });
    },

    deleteImage(imageId: string): ResultAsync<void, ImageServiceUnavailable> {
      const path: DeleteImageData['url'] = '/internal/images/{imageId}';
      const url = urlOf(path, imageId);

      return send('DELETE', url).map((response) => expectStatus(response, 204));
    },
  };

  function urlOf(path: GetOwnImageData['url'] | DeleteImageData['url'], imageId: string): URL {
    return new URL(path.replace('{imageId}', encodeURIComponent(imageId)), settings.baseUrl);
  }

  /** The answer, unless it's a 5xx or there's none. */
  function send(method: 'GET' | 'DELETE', url: URL): ResultAsync<Response, ImageServiceUnavailable> {
    const headers = new Headers();
    const requestId = getCurrentRequestId();
    if (requestId !== undefined) headers.set('X-Request-Id', requestId);

    return safeTry(async function* () {
      const response = yield* await ResultAsync.fromPromise(
        fetch(url, { method, headers, signal: AbortSignal.timeout(settings.timeoutMs) }),
        (error) => logUnavailable(method, url, { error })
      );
      if (response.status >= 500) {
        await response.body?.cancel();
        return err(logUnavailable(method, url, { status: response.status }));
      }
      return ok(response);
    });
  }
}

async function expectStatus(response: Response, status: number): Promise<void> {
  if (response.status === status) return;

  await response.body?.cancel();
  throw new Error(`media-service answered ${response.status} to ${response.url}`);
}

function logUnavailable(
  method: string,
  url: URL,
  failure: { error: unknown } | { status: number }
): ImageServiceUnavailable {
  const { logger, logContext } = getCurrentLogger();
  logger.warn('media-service did not answer', {
    source: LOG_SOURCE,
    context: { ...logContext, method, path: url.pathname },
    ...failure,
  });
  return IMAGE_SERVICE_UNAVAILABLE;
}

/** Where media-service is, e.g. `http://media-service:3000`, and how long a call waits for it. */
export type ImageClientSettings = { baseUrl: string; timeoutMs: number };

export type ImageClient = ReturnType<typeof createImageClient>;
