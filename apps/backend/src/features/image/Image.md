# Image

[← Features](../Features.md)

The images that users upload, such as a post's cover or a user's avatar. Its routes are in media-service's contract, [apps/media-service/openapi.yaml](../../../../media-service/openapi.yaml), since media-service serves them, and other modules use it through [index.ts](./index.ts).

1. [Uploading](#uploading)
2. [Limitations](#limitations)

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

The file goes to MinIO under `<id>.webp` before the row is inserted, and is deleted again when the insert fails. `GET /images/{id}` serves only an image that has a row.

## Limitations

- An uploaded image that nothing shows stays. A cleanup of the old ones will come if the storage grows.
- A deleted user's rows go with them, so their files are no longer served, but the files stay in MinIO until such a cleanup.
- `GET /images/{id}` needs no token, so the cover of a private post, or of one for followers, shows to whoever has its URL. The id is a random UUID, which can't be guessed; that's acceptable until such a post's cover needs more.
- Uploads have no rate limit of their own.
