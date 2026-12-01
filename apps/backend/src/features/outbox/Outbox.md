# Outbox

[← Features](../Features.md)

The events that the backend sends to the other services, such as `user.deleted`, which tells media-service to delete a deleted user's images. The events go through a BullMQ queue in Redis, whose name and payloads [service-lib's events.ts](../../../../../packages/service-lib/src/events.ts) defines for both services.

1. [Sending an event](#sending-an-event)
2. [Limitations](#limitations)

## Sending an event

A change and its event are written in one transaction, to the `outbox_event` table, so that the other services hear of every change that commits, and only of those. The relay, which the backend starts with the API, sends them to the queue afterwards:

```mermaid
sequenceDiagram
    participant A as API
    participant D as PostgreSQL
    participant R as Outbox relay
    participant Q as Redis (the events queue)
    participant M as media-service

    A->>D: in one transaction: delete the user, write user.deleted
    loop every second
        R->>D: lock the oldest unsent events (for update skip locked)
        R->>Q: add each as a job, with the id outbox-<id>
        R->>D: mark them sent, and commit
    end
    Q->>M: the job, to media-service's worker
    M->>M: delete the user's files, then their rows
```

- **Two relays never send one event at once.** `for update skip locked` gives each relay the rows that no other relay holds.
- **An event that a round sends twice is one job.** That happens when the queue took a job and the round failed before it marked the event sent. The job's id comes from the event's id, and the queue doesn't add a job with an id it holds.
- **A failed round marks nothing,** and the next round sends the same events.
- **A job that fails is tried again**, six times in all, with a growing wait between the tries.

Redis writes every change to its append-only file in a volume, so that an event waiting in the queue outlives a restart of Redis.

## Limitations

- BullMQ gives each job to one worker, so the queue has one service that reads it, media-service. A second service that needs the same events will get a queue of its own, which the relay adds each event to.
- The sent events stay in the table. A cleanup of the old ones will come if the table grows.
