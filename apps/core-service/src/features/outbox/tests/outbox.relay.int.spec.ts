import {
  CATALOG_SERVICE_QUEUE,
  EVENT_QUEUES,
  MEDIA_SERVICE_QUEUE,
  type EventQueue,
  type ServiceEvent,
} from '@library-community/service-lib';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { outboxRepo } from '../../../../test/repos.ts';
import { db } from '../../../db/db.ts';
import { redis } from '../../../redis.ts';
import { createOutboxRelay, type OutboxRelay } from '../outbox.relay.ts';

let eventQueues: Record<EventQueue, Queue>;
let outboxRelay: OutboxRelay;

beforeEach(() => {
  // Under a prefix of the test's own, so that no other test's jobs are in them.
  const prefix = `test-${randomUUID()}`;
  eventQueues = Object.fromEntries(
    EVENT_QUEUES.map((name) => [name, new Queue(name, { connection: redis, prefix })])
  ) as Record<EventQueue, Queue>;
  outboxRelay = createOutboxRelay({ outboxRepo, eventQueues });
});

afterEach(async () => {
  await outboxRelay.stop();
  for (const queue of Object.values(eventQueues)) {
    await queue.obliterate({ force: true });
    await queue.close();
  }
});

function addUserDeletedEvent(userId: number): Promise<number> {
  return addEvent({ type: 'user.deleted', payload: { userId } });
}

async function addEvent(event: ServiceEvent): Promise<number> {
  (await outboxRepo.add(event))._unsafeUnwrap();
  const row = await db
    .selectFrom('outbox_event')
    .select('id')
    .orderBy('id', 'desc')
    .executeTakeFirstOrThrow();
  return row.id;
}

function findUnsentEventIds() {
  return db
    .selectFrom('outbox_event')
    .select('id')
    .where('sentAt', 'is', null)
    .execute()
    .then((events) => events.map((event) => event.id));
}

async function findJobs(queue: EventQueue = MEDIA_SERVICE_QUEUE) {
  const jobs = await eventQueues[queue].getJobs(['waiting']);
  return jobs
    .map((job) => ({ id: job.id, name: job.name, data: job.data }))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

test('puts each unsent event in the queue, named after its type and with its payload, and marks it sent', async () => {
  const ivansEventId = await addUserDeletedEvent(7);
  const mariasEventId = await addUserDeletedEvent(8);

  const sentCount = await outboxRelay.relayUnsentEvents();

  expect(sentCount).toBe(2);
  expect(await findJobs()).toEqual([
    { id: `outbox-${ivansEventId}`, name: 'user.deleted', data: { userId: 7 } },
    { id: `outbox-${mariasEventId}`, name: 'user.deleted', data: { userId: 8 } },
  ]);
  expect(await findUnsentEventIds()).toEqual([]);
});

test('sends nothing when every event was sent', async () => {
  await addUserDeletedEvent(7);
  await outboxRelay.relayUnsentEvents();

  const sentCount = await outboxRelay.relayUnsentEvents();

  expect(sentCount).toBe(0);
  expect(await findJobs()).toHaveLength(1);
});

test('puts each event in the queues of the services that read its type only', async () => {
  const deletedEventId = await addUserDeletedEvent(7);
  const changedEventId = await addEvent({
    type: 'user.changed',
    payload: { userId: 8, name: 'maria', avatar: null },
  });

  await outboxRelay.relayUnsentEvents();

  expect(await findJobs(MEDIA_SERVICE_QUEUE)).toEqual([
    { id: `outbox-${deletedEventId}`, name: 'user.deleted', data: { userId: 7 } },
  ]);
  expect(await findJobs(CATALOG_SERVICE_QUEUE)).toEqual([
    { id: `outbox-${deletedEventId}`, name: 'user.deleted', data: { userId: 7 } },
    {
      id: `outbox-${changedEventId}`,
      name: 'user.changed',
      data: { userId: 8, name: 'maria', avatar: null },
    },
  ]);
});

test('marks nothing sent when a queue fails, so that the next round sends the events', async () => {
  const eventId = await addUserDeletedEvent(7);
  const failingQueue = { add: vi.fn(async () => Promise.reject(new Error('Redis is down'))) };
  const failingRelay = createOutboxRelay({
    outboxRepo,
    eventQueues: { ...eventQueues, [CATALOG_SERVICE_QUEUE]: failingQueue },
  });

  await expect(failingRelay.relayUnsentEvents()).rejects.toThrow('Redis is down');
  expect(await findUnsentEventIds()).toEqual([eventId]);

  expect(await outboxRelay.relayUnsentEvents()).toBe(1);
  expect(await findUnsentEventIds()).toEqual([]);
});

test('keeps one job for an event that the queue took before its round failed', async () => {
  const eventId = await addUserDeletedEvent(7);
  await eventQueues[MEDIA_SERVICE_QUEUE].add(
    'user.deleted',
    { userId: 7 },
    { jobId: `outbox-${eventId}` }
  );

  await outboxRelay.relayUnsentEvents();

  expect(await findJobs()).toEqual([
    { id: `outbox-${eventId}`, name: 'user.deleted', data: { userId: 7 } },
  ]);
});

test('sends the events of every round once started, and starts no round once stopped', async () => {
  outboxRelay.start(20);
  await addUserDeletedEvent(7);
  await vi.waitFor(async () => expect(await findUnsentEventIds()).toEqual([]));

  await outboxRelay.stop();
  const lateEventId = await addUserDeletedEvent(8);
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(await findUnsentEventIds()).toEqual([lateEventId]);
});

test('finishes the round that runs when stopped during it, and starts no other', async () => {
  await addUserDeletedEvent(7);

  outboxRelay.start(20);
  await outboxRelay.stop();
  const lateEventId = await addUserDeletedEvent(8);
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(await findUnsentEventIds()).toEqual([lateEventId]);
});

test('fails the round, and keeps the event unsent, for a type that no service reads', async () => {
  const row = await db
    .insertInto('outbox_event')
    .values({ type: 'user.renamed', payload: JSON.stringify({ userId: 7 }) })
    .returning('id')
    .executeTakeFirstOrThrow();

  await expect(outboxRelay.relayUnsentEvents()).rejects.toThrow(
    'No queue reads the events of type "user.renamed"'
  );
  expect(await findUnsentEventIds()).toEqual([row.id]);
});
