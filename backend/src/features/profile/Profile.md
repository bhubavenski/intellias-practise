# Profile

[← Features](../Features.md)

What a user shows the other signed-in users about themselves, and how they change it. Its routes are in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml). It reads the user through the `UserService` of the [user module](../user/User.md), turns the names of the interests into tags through the `TagService` of the [tag module](../tag/Tag.md), and keeps the authors a user follows from the catalog of the [author module](../author/Author.md). Its tables are deleted with the user, through their foreign keys.

1. [The avatar and the cover](#the-avatar-and-the-cover)
2. [Limitations](#limitations)

## The avatar and the cover

```mermaid
flowchart LR
  upload(["POST /images"]) --> id["image id"] --> put(["PUT /me/avatar or /me/cover"])
  put --> own{"one of the user's images?"}
  own -->|no| unknown([422 UNKNOWN_IMAGE])
  own -->|yes| row["its id stored in the user's row"] --> old{"replaced an image?"}
  old -->|no| done([200])
  old -->|yes| shown{"still shown elsewhere?"}
  shown -->|yes| done
  shown -->|no| deleted["deleted from MinIO, with its row"] --> done
```

The avatar and the cover are images of the [image module](../image/Image.md), which checks, resizes and stores the file, and serves it. The user's row keeps their ids, in `user.avatarImageId` and `user.coverImageId`, which only this module writes. The [user module](../user/User.md) reads the avatar too, for `GET /me`. `null` removes one. An image can be both, or also a post's cover: the foreign keys keep an image that something still shows, and deleting it is skipped.

## Limitations

- When two `PUT`s replace the same section at once, e.g. from two tabs, the one that runs last stays. That's acceptable while only the profile's owner writes it.
- The API stores an avatar in the shape it was uploaded in, and doesn't make it square: the profile page has the user crop it to a square before the upload. A small version, made on upload, will come if a page needs to load many avatars at once.
- Deleting a replaced image happens after the user's transaction, since MinIO isn't part of it: a failure there leaves an image that nothing shows, as for a post's cover.
