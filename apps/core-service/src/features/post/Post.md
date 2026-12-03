# Post

[← Features](../Features.md)

The posts on the users' walls and in their feeds: a title, a summary under it, a body, a cover, the book it's about, tags and a visibility. Its routes are in the contract, [apps/core-service/openapi.yaml](../../../openapi.yaml), and other modules use it through [index.ts](./index.ts).

1. [The content model](#the-content-model)
2. [Who may do what](#who-may-do-what)
3. [Publishing again](#publishing-again)
4. [Reposts](#reposts)
5. [Feeds](#feeds)
6. [Limitations](#limitations)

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

|                                  | Public post                                                     | Post for followers                                              | Private post                                                |
| -------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| Its author                       | reads, edits, deletes                                           | reads, edits, deletes                                           | reads, edits, deletes                                       |
| A user who follows the author    | reads and likes; an edit or a delete gets 403 `NOT_POST_AUTHOR` | reads and likes; an edit or a delete gets 403 `NOT_POST_AUTHOR` | gets 404 `POST_NOT_FOUND`, as for a post that doesn't exist |
| Another signed-in user           | reads and likes; an edit or a delete gets 403 `NOT_POST_AUTHOR` | gets 404 `POST_NOT_FOUND`, as for a post that doesn't exist     | gets 404 `POST_NOT_FOUND`, as for a post that doesn't exist |

The rule is one SQL condition, `readableBy` in [post.repo.ts](./post.repo.ts), which the walls, the feeds, the search and `findPostForPermissionCheck()` share, so a post that a user may not read is never listed, found or opened. A follow is a row of `user_follow_xref` from the [profile module](../profile/Profile.md): who unfollows a user stops seeing their posts for followers at once.

A like is a row of `content_like_xref`: a second like of the same post changes nothing, and so does taking back a like that isn't there. A post counts its likes and its comments, with the replies, and tells the viewer whether they like it. The [comment module](../comment/Comment.md) asks `checkPostReadable` before it shows or writes a post's comments.

A cover is one of the author's own images, which no other post has: the unique key on `post.coverImageId` answers a second post with 409 `IMAGE_IN_USE`. A cover that an edit replaces or removes, and the cover of a deleted post, are deleted through the [image module](../image/Image.md), unless something else still shows them, e.g. as an avatar. That module checks a new cover with media-service, which keeps the images, before the post is written (see [Showing an image](../image/Image.md#showing-an-image)).

A post may be about a book of the [catalog](../book/Book.md): its draft takes the work key of a book from `GET /books`. The book belongs to `content`, since notes and forum topics will be about books too.

A wall pages by the posts' ids, the newest first: `before` is the id of the last post of the previous page. Unlike an offset, a post published meanwhile doesn't shift the next page. A wall takes the tag, book and area filters of the [feeds](#feeds), and two of its own: the visibilities, a repost's own and not its original's, and the type, the user's own posts or their reposts. The wall's counts tell for each tag and each book of its posts how many posts the wall would list with it, as the [catalog's counts](../book/Book.md) do for the books.

## Publishing again

A client makes an `Idempotency-Key` once for the post it publishes, and sends it with every `POST /posts` for that post, e.g. again after an answer was lost on the way. `content.idempotencyKey` keeps it, and the unique key on the author and the key lets an author publish one post with it:

```mermaid
flowchart LR
  publish(["POST /posts with a key"]) --> known{"has the author<br/>a post with the key?"}
  known -->|yes| replayed(["201 with that post,<br/>Idempotent-Replayed: true"])
  known -->|no| write["writes the post"]
  write -->|"another request with the<br/>key wrote one meanwhile"| replayed
  write --> created([201 with the new post])
```

The answer is the post as it's stored, also when the repeat's body differs, so that the editor can tell its author that the post was already published, and keep the changes made after the first attempt. The key is checked before the cover, so a repeat with the same cover gets the post, not 409 `IMAGE_IN_USE`.

## Reposts

A repost is a post with `isRepost` and the `repostOfId` of the post it reposts, with a title and a body of its own, or none. It always points to the first original: a repost of a repost reposts its original, so that reposts are never nested and a post shows at most one level inside it.

```mermaid
flowchart LR
  repost(["POST /posts with repostOfId"]) --> readable{"may the user read it?"}
  readable -->|no| unknown([422 UNKNOWN_POST])
  readable -->|yes| isRepost{"is it a repost?"}
  isRepost -->|no| notPrivate{"not private?"}
  isRepost -->|"yes: its original"| originalReadable{"still there, may the user<br/>read it, and not private?"}
  notPrivate -->|no| notRepostable([422 NOT_REPOSTABLE])
  originalReadable -->|no| notRepostable
  notPrivate -->|yes| stored([201])
  originalReadable -->|yes| stored
```

A repost outlives its original: the foreign key sets `repostOfId` to null when the original is deleted, and `isRepost` still tells what the post is, so it shows with `repostOf` null, as it does to a viewer who may not read the original, e.g. a public repost of a post for the followers of a user they don't follow. An edit keeps what a post reposts, and lets a repost go without a title; any other post needs one, which the service checks, since the schema can't tell a repost from its body.

## Feeds

The following feed lists the posts and reposts of the users the viewer follows, the public ones and those for their followers, from `user_follow_xref` of the [profile module](../profile/Profile.md), and pages by id like a wall. The trending feed lists every public post that isn't a repost: a repost's attention goes to its original, which counts it as three likes, so that a popular post shows once.

```mermaid
flowchart LR
  posts[(public posts, not reposts)] --> filters["the filters, and published<br/>in the period and by rankedAt"]
  filters --> score["likes + 2 × comments + 3 × reposts<br/>÷ (hours old + 2)^1.5"]
  score --> page["a page by offset,<br/>the highest first"]
```

Dividing by the age makes a post sink as it gets older, unless it keeps drawing attention; the 2 hours added keep a post of a few minutes from jumping to the top with its first like. The places change with time, so the first page fixes the time they're counted up to, `rankedAt`, which the next pages pass back: the ages stay the same between pages, and the posts published meanwhile stay out of the pages.

Both feeds take the same filters. The text is searched in `post.searchText`, the title, summary and body lowercased with their runs of whitespace collapsed, which Postgres generates on every write. A typo is let through only against `post.titleAndSummaryText`, the same without the body, since a long body has a part close to almost any short query. A repost matches when it or its original matches, so that a plain repost, without text or tags of its own, is found by its original's.

## Limitations

- The trending feed counts the place of every post of the period on each request. A table of the places, refreshed every few minutes, will come if that gets slow.
- A post that gets likes, comments or reposts between two pages of the trending feed can move to a page already read, or one not read yet, and show twice or not at all, so a client leaves out a post it already shows. The table of places above would keep them still between its refreshes.
- Deleting a cover in media-service happens after the post's transaction, since media-service isn't part of it: a failure there leaves an image that no post shows.
- An edit replaces the whole post, so two edits at once, e.g. from two tabs, keep the one that runs last.
- A deleted post's key goes with it, so a repeat of its request publishes it again. A client sends a repeat only until it gets an answer, so that would take an answer lost, then the post deleted from elsewhere before the repeat; that's acceptable.
