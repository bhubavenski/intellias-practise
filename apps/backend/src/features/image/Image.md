# Image

[← Features](../Features.md)

The images that posts and profiles show, such as a post's cover or a user's avatar. media-service keeps the images themselves, uploads and serves them (see [its Image.md](../../../../media-service/src/features/image/Image.md)). This module checks an image with media-service before a post or a profile shows it, keeps the backend's copy of it, and deletes it when nothing shows it anymore. Other modules use it through [index.ts](./index.ts).

1. [The copy](#the-copy)
2. [Showing an image](#showing-an-image)
3. [Deleting an image](#deleting-an-image)
4. [Limitations](#limitations)

## The copy

The `image` table keeps, for each image that a post or a profile shows, its id, the user who uploaded it and its size in pixels. The queries of posts, comments, users and profiles join it to answer an image with its size, without calling media-service.

The post's and the profile's repos create the copy's row in the transaction that makes the image a cover or an avatar. A row that exists is kept, e.g. for an avatar that becomes the profile cover too.

## Showing an image

A new cover, avatar or profile cover is checked with media-service's internal route first, through the client of [image-client](../image-client/image-client.ts):

```mermaid
flowchart LR
  pick(["an image id for a cover or an avatar"]) --> check{"GET /internal/images/{id}?ownerId= in media-service"}
  check -->|"200: the user's image"| write["the copy and the change, in one transaction"] --> done([200 or 201])
  check -->|"404: another user's, or none"| unknown([422 UNKNOWN_IMAGE])
  check -->|"no answer in time, or a 5xx"| unavailable([503 IMAGE_SERVICE_UNAVAILABLE])
```

The client waits `MEDIA_SERVICE_TIMEOUT_MS` for an answer, 3 seconds by default, and sends the request's `X-Request-Id` along, so that both services log the call under one id. Its types are generated from media-service's internal contract, [apps/media-service/openapi.internal.yaml](../../../../media-service/openapi.internal.yaml), with `pnpm run api:generate`.

## Deleting an image

The image that an edit replaces or removes, and the cover of a deleted post, are deleted once the change has committed. `deleteImage()` deletes the copy's row first: the foreign keys keep it while another post or the profile still shows the image, and then nothing else is deleted. Otherwise it asks media-service to delete the image with `DELETE /internal/images/{id}`.

## Limitations

- A deleted user's copies go with them, but media-service keeps their images, since nothing tells it about the deletion. The `user.deleted` event, the next planned change, will let media-service delete them.
- An image that media-service can't delete at the moment stays in it, without a copy, and the failure is only logged. Nothing shows such an image, so it waits for the cleanup of the images that nothing shows, which media-service's limitations describe.
