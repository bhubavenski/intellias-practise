# Comment

[← Features](../Features.md)

The comments under the posts, the replies to them, and their likes. Its routes are in the contract, [packages/openapi/openapi.yaml](../../../../../packages/openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

1. [Comments and replies](#comments-and-replies)
2. [Who sees them](#who-sees-them)
3. [Who changes them](#who-changes-them)
4. [Limitations](#limitations)

## Comments and replies

A comment belongs to a `content`, like a like and a tag, so that notes and forum topics will take comments without a change here. `parentCommentId` makes it a reply, one level deep:

```mermaid
flowchart TD
  draft(["POST /posts/{id}/comments"]) --> readable{"may the author read the post?"}
  readable -->|no| notFound([404 POST_NOT_FOUND])
  readable -->|yes| parent{"parentCommentId?"}
  parent -->|none| stored([201: a comment on the post])
  parent -->|"another post's, or no comment's"| unknown([422 UNKNOWN_COMMENT])
  parent -->|"a reply's"| nested([422 REPLY_TO_REPLY])
  parent -->|"a comment's on the post"| reply([201: a reply])
```

A post's comments and a comment's replies come a page at a time, the oldest first, so that a thread reads in order: `after` is the id of the last comment of the previous page.

## Who sees them

A post's comments belong to its readers: the [post module](../post/Post.md)'s `checkPostReadable` decides, and a comment on a post that the viewer can't read answers 404 `COMMENT_NOT_FOUND`, as the post answers `POST_NOT_FOUND`, so that neither tells that it exists.

## Who changes them

Only a comment's author edits or deletes it. Another user who may read the comment gets 403 `NOT_COMMENT_AUTHOR`; one who may not gets 404 `COMMENT_NOT_FOUND`, as for a read. Deleting a comment takes its replies and likes with it, through `ON DELETE CASCADE`.

## Limitations

- An edited comment isn't marked as edited, since a comment keeps only its `createdAt`. Marking it would take an `updatedAt` column, as a post has.
- A comment whose author is gone takes the other users' replies with it, through `ON DELETE CASCADE`.
