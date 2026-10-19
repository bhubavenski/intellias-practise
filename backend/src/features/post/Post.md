# Post

[← Features](../Features.md)

The posts on the users' walls: a title, a summary under it, a body, a cover, the book it's about, tags and a visibility. Its routes are in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

1. [The content model](#the-content-model)
2. [Who may do what](#who-may-do-what)
3. [Reposts](#reposts)
4. [Limitations](#limitations)

## The content model

Posts, and later notes and forum topics, share an author, a visibility, likes, comments and tags, so the tables follow Class Table Inheritance:

```mermaid
erDiagram
  user ||--o{ content : writes
  content ||--o| post : "is, for kind 'post'"
  content ||--o{ content_tag_xref : has
  tag ||--o{ content_tag_xref : "is in"
  image |o--o| post : "is the cover of"
  book |o--o{ content : "is about"
  content |o--o{ post : "is reposted by"
```

`content` holds what every kind has, and `post` adds a post's own fields under the same id. Likes, comments and tags point to `content`, so each is written once for every kind, and a feed or a search that mixes the kinds reads one table. A new kind adds its table and a value of `content.kind`.

Writing a post touches three tables, so [post.repo.ts](./post.repo.ts) does it in one transaction, with the repos of `content` and `content_tag_xref`: each repo names the keys of its own table's constraints.

## Who may do what

|                        | Public post                                           | Private post                                                |
| ---------------------- | ----------------------------------------------------- | ----------------------------------------------------------- |
| Its author             | reads, edits, deletes                                 | reads, edits, deletes                                       |
| Another signed-in user | reads and likes; an edit or a delete gets 403 `NOT_POST_AUTHOR` | gets 404 `POST_NOT_FOUND`, as for a post that doesn't exist |

A like is a row of `content_like_xref`: a second like of the same post changes nothing, and so does taking back a like that isn't there. A post counts its likes and its comments, with the replies, and tells the viewer whether they like it. The [comment module](../comment/Comment.md) asks `checkPostReadable` before it shows or writes a post's comments.

A cover is one of the author's own images, which no other post has: the unique key on `post.coverImageId` answers a second post with 409 `IMAGE_IN_USE`. A cover that an edit replaces or removes, and the cover of a deleted post, are deleted from the [image module](../image/Image.md), unless something else still shows them, e.g. as an avatar.

A post may be about a book: its draft takes the work key of a book from `GET /books`, and the [book module](../book/Book.md) stores the book the first time a post links it. The book belongs to `content`, since notes and forum topics will be about books too.

A wall pages by the posts' ids, the newest first: `before` is the id of the last post of the previous page. Unlike an offset, a post published meanwhile doesn't shift the next page.

## Reposts

A repost is a post with `isRepost` and the `repostOfId` of the post it reposts, with a title and a body of its own, or none. It always points to the first original: a repost of a repost reposts its original, so that reposts are never nested and a post shows at most one level inside it.

```mermaid
flowchart LR
  repost(["POST /posts with repostOfId"]) --> readable{"may the user read it?"}
  readable -->|no| unknown([422 UNKNOWN_POST])
  readable -->|yes| isRepost{"is it a repost?"}
  isRepost -->|no| public{"public?"}
  isRepost -->|"yes: its original"| originalPublic{"still there, and public?"}
  public -->|no| notRepostable([422 NOT_REPOSTABLE])
  originalPublic -->|no| notRepostable
  public -->|yes| stored([201])
  originalPublic -->|yes| stored
```

A repost outlives its original: the foreign key sets `repostOfId` to null when the original is deleted, and `isRepost` still tells what the post is, so it shows with `repostOf` null, as it does to a viewer who can't read an original made private since. An edit keeps what a post reposts, and lets a repost go without a title; any other post needs one, which the service checks, since the schema can't tell a repost from its body.

## Limitations

- Visibility is public or private. `followers` will come with following users.
- Deleting a cover happens after the post's transaction, since MinIO isn't part of it: a failure there leaves an image that no post shows.
- An edit replaces the whole post, so two edits at once, e.g. from two tabs, keep the one that runs last.
