# Image

[← media-service](../../../Readme.md)

The images that users upload, such as a post's cover or a user's avatar. The public routes are in [openapi.yaml](../../../openapi.yaml), and the routes for the other services in [openapi.internal.yaml](../../../openapi.internal.yaml).

1. [Uploading](#uploading)
2. [Checking and deleting](#checking-and-deleting)
3. [A deleted user's images](#a-deleted-users-images)
4. [Limitations](#limitations)

## Uploading

```mermaid
flowchart LR
  file(["POST /images"]) --> size{"up to 5 MB?"}
  size -->|no| large([413 IMAGE_TOO_LARGE])
  size -->|yes| type{"JPEG, PNG or WebP by its bytes?"}
  type -->|no| unsupported([415 UNSUPPORTED_IMAGE_TYPE])
  type -->|yes| decode{"sharp decodes it?"}
  decode -->|no| invalid([400 INVALID_IMAGE])
  decode -->|yes| store["WebP, upright, at most 2048 px, no metadata"] --> minio[(MinIO)] --> row[(image row)] --> created([201])
```

The type comes from the file's first bytes, with file-type, since the name and the `Content-Type` are whatever the client says. Re-encoding the file with sharp drops its metadata, such as a photo's location, and turns it by its EXIF orientation, so that it shows upright without it.

The file goes to MinIO under `<id>.webp` before the row is inserted, and is deleted again when the insert fails. `GET /images/{imageId}` serves only an image that has a row.

## Checking and deleting

core-service shows the images, so it asks this service about them through the internal routes:

- Before an image becomes a post's cover, an avatar or a profile cover, `GET /internal/images/{imageId}?ownerId=` checks that the user uploaded it. Another user's image gets the same 404 as one that doesn't exist, so that the answer doesn't tell whose an image is.
- When an image stops being shown, `DELETE /internal/images/{imageId}` deletes its row and its file. The service doesn't know which posts or profiles show an image, so core-service checks that nothing shows it first.

## A deleted user's images

When a user deletes their account, core-service sends the `user.deleted` event through media-service's queue of events in Redis (see core-service's [Outbox.md](../../../../core-service/src/features/outbox/Outbox.md)). The worker of [image.worker.ts](./image.worker.ts) reads it and deletes the files of all the user's images, then their rows, also of the images that nothing showed.

The files go first: when a file can't be deleted, e.g. while MinIO is down, the job fails with the rows still there, and BullMQ's next try finds the images again. The same event coming twice deletes nothing more. The worker starts with the service, also while Redis is down, and reads the events that waited once Redis is back.

## Limitations

- The `ownerId` of an image isn't checked against the users, who are in core-service's database. An upload with the access token of a user who was just deleted is stored, since the token stays valid for up to 15 minutes, and the `user.deleted` event, which came before it, doesn't delete it. Such an image is never shown, because core-service no longer has the user, and it stays like any image that nothing shows.
- An uploaded image that nothing shows stays. A cleanup of the old ones will come if the storage grows.
- `GET /images/{imageId}` needs no token, so the cover of a private post, or of one for followers, shows to whoever has its URL. The id is a random UUID, which can't be guessed; that's acceptable until such a post's cover needs more.
- Uploads have no rate limit of their own.
