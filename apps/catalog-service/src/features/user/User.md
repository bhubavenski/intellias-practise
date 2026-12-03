# User

[← catalog-service](../../../Readme.md)

The copy of core-service's users who wrote a review: their id, their name and their avatar, which a review shows. core-service owns the users, so this module never changes a user on its own; it follows what core-service says.

1. [How the copy is made](#how-the-copy-is-made)
2. [How the copy follows core-service](#how-the-copy-follows-core-service)
3. [Limitations](#limitations)

## How the copy is made

A user gets into the copy with their first review. Before the review is saved, `copyUser(userId)` asks core-service for the user with `GET /internal/users`, unless the copy has them already:

- core-service has the user, so the copy gets their name and avatar, and the review is saved.
- core-service has no such user, e.g. one deleted after their access token was issued, so the review gets `401 INVALID_ACCESS_TOKEN`.
- core-service doesn't answer within `CORE_SERVICE_TIMEOUT_MS`, so the review gets `503 CORE_SERVICE_UNAVAILABLE` and nothing is saved.

The recommendations ask core-service the same way for the tag ids of the user's interests, on every request, and copy nothing.

## How the copy follows core-service

core-service sends two events to catalog-service's queue, `catalog-service-events`, which [user.worker.ts](./user.worker.ts) reads:

```mermaid
sequenceDiagram
    participant B as core-service
    participant Q as Redis (catalog-service-events)
    participant W as user worker
    participant D as catalog database

    B->>Q: user.changed { userId, name, avatar }, after a new avatar
    Q->>W: the job
    W->>D: update the user, if the copy has them
    B->>Q: user.deleted { userId }, after a deleted account
    Q->>W: the job
    W->>D: delete the user, and with them their reviews
```

- **`user.changed` updates a copied user only.** A user without a review isn't copied, so their new avatar changes nothing here.
- **`user.deleted` deletes the user's reviews too**, through the foreign key of `book_review.userId`, which deletes in cascade.
- **An event that comes twice changes nothing more**, since both handlers leave the copy as the event describes it.
- **A job that fails, e.g. while the database is down, is tried again**, as core-service's job options say: six times in all, with a growing wait between the tries.

## Limitations

- Two avatar changes close together can reach the copy in the other order when the first one's job fails and is tried again later, so the copy shows the older avatar until the next change. The avatar of a review is a small picture, so this is acceptable; the payload can carry the time of the change, which the update compares, if it turns out to matter.
- A user who renames themselves keeps their old name in the copy: core-service has no rename yet, so it sends no event for one. `user.changed` carries the name, so a rename will only need to send it.
