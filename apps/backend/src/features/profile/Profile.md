# Profile

[← Features](../Features.md)

What a user shows the other signed-in users about themselves, and how they change it. Its routes are in the contract, [packages/openapi/openapi.yaml](../../../../../packages/openapi/openapi.yaml). It reads the user through the `UserService` of the [user module](../user/User.md), turns the names of the interests into tags through the `TagService` of the [tag module](../tag/Tag.md), and keeps the authors a user follows from the catalog of the [author module](../author/Author.md), and the users they follow. Its tables are deleted with the user, through their foreign keys.

1. [The avatar and the cover](#the-avatar-and-the-cover)
2. [Following users](#following-users)
3. [Finding users](#finding-users)
4. [Limitations](#limitations)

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

## Following users

A follow is a row of `user_follow_xref`, from the follower to the user they follow. As with a like, following again changes nothing, and so does unfollowing a user who isn't followed. A user can't follow themself: the service answers 422 `CANNOT_FOLLOW_YOURSELF`, and the table's CHECK keeps such a row out. A profile counts the user's followers and the users they follow, and tells the viewer whether they follow the user.

The signed-in user lists the users they follow with `GET /me/following`, the one followed last first by the follow's `createdAt`. It pages by offset, so a client that unfollows a user from a page it shows asks for the next one with an offset smaller by one for each.

## Finding users

`GET /users` finds the users whose name contains the query, also with a typo, through pg_trgm, as the authors' search does. The interests and the authors searched for split them in two, so that a page can show the users who share everything first, and the ones who share only part of it after them:

```mermaid
flowchart LR
  search(["GET /users"]) --> chosen{"interests or authors searched for?"}
  chosen -->|no| everyone["exact: every user whose name matches<br/>partial: none"]
  chosen -->|yes| count["how many of them the user has"]
  count -->|all| exact([exact])
  count -->|"some, not all"| partial(["partial, the most first"])
  count -->|none| out([left out])
```

The signed-in user is left out of both.

## Limitations

- When two `PUT`s replace the same section at once, e.g. from two tabs, the one that runs last stays. That's acceptable while only the profile's owner writes it.
- The API stores an avatar in the shape it was uploaded in, and doesn't make it square: the profile page has the user crop it to a square before the upload. A small version, made on upload, will come if a page needs to load many avatars at once.
- The search counts the followers of every user that matches, to order them, and the posts and their likes of every user it returns. That's fast for a community of thousands; with many more users, the counts will be kept in the `user` table.
- Deleting a replaced image happens after the user's transaction, since MinIO isn't part of it: a failure there leaves an image that nothing shows, as for a post's cover.
