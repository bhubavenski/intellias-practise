# Outbox

[← Features](../Features.md)

The events that core-service sends to the other services, such as `user.deleted`, which tells media-service to delete a deleted user's images and catalog-service to delete their reviews. The events go through BullMQ queues in Redis, one for each service that reads them, since BullMQ gives each job to one worker. [service-lib's events.ts](../../../../../packages/service-lib/src/events.ts) defines the queues, the payloads and which queues each type of event goes to, for every service.

1. [Sending an event](#sending-an-event)
2. [Limitations](#limitations)

## Sending an event

A change and its event are written in one transaction, to the `outbox_event` table, so that the other services hear of every change that commits, and only of those. The relay, which core-service starts with the API, puts each of them in every queue that reads its type afterwards:

```mermaid
sequenceDiagram
    participant A as API
    participant D as PostgreSQL
    participant R as Outbox relay
    participant Q as Redis (media-service's queue)
    participant M as media-service

    A->>D: in one transaction: delete the user, write user.deleted
    loop every second
        R->>D: lock the oldest unsent events (for update skip locked)
        R->>Q: add each as a job, with the id outbox-<id>, to each queue of its type
        R->>D: mark them sent, and commit
    end
    Q->>M: the job, to media-service's worker
    M->>M: delete the user's files, then their rows
```

- **Two relays never send one event at once.** `for update skip locked` gives each relay the rows that no other relay holds.
- **An event that a round sends twice is one job in each queue.** That happens when a queue took a job and the round failed before it marked the event sent. The job's id comes from the event's id, and a queue doesn't add a job with an id it holds.
- **A failed round marks nothing,** and the next round sends the same events.
- **A job that fails is tried again**, six times in all, with a growing wait between the tries.

Redis writes every change to its append-only file in a volume, so that an event waiting in a queue outlives a restart of Redis.

## Limitations

- The sent events stay in the table. A cleanup of the old ones will come if the table grows.
