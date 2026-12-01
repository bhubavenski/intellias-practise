import { EVENTS_QUEUE } from '@library-community/service-lib';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { outboxRepo } from '../../../../test/repos.ts';
import { db } from '../../../db/db.ts';
import { redis } from '../../../redis.ts';
import { createOutboxRelay, type OutboxRelay } from '../outbox.relay.ts';

let eventQueue: Queue;
let outboxRelay: OutboxRelay;

beforeEach(() => {
  // Under a prefix of the test's own, so that no other test's jobs are in it.
  eventQueue = new Queue(EVENTS_QUEUE, { connection: redis, prefix: `test-${randomUUID()}` });
  outboxRelay = createOutboxRelay({ outboxRepo, eventQueue });
});

afterEach(async () => {
  await outboxRelay.stop();
  await eventQueue.obliterate({ force: true });
  await eventQueue.close();
});

async function addUserDeletedEvent(userId: number): Promise<number> {
  (await outboxRepo.add({ type: 'user.deleted', payload: { userId } }))._unsafeUnwrap();
  const event = await db
    .selectFrom('outbox_event')
    .select('id')
    .orderBy('id', 'desc')
    .executeTakeFirstOrThrow();
  return event.id;
}

function findUnsentEventIds() {
  return db
    .selectFrom('outbox_event')
    .select('id')
    .where('sentAt', 'is', null)
    .execute()
    .then((events) => events.map((event) => event.id));
}

async function findJobs() {
  const jobs = await eventQueue.getJobs(['waiting']);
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

test('marks nothing sent when the queue fails, so that the next round sends the events', async () => {
  const eventId = await addUserDeletedEvent(7);
  const failingRelay = createOutboxRelay({
    outboxRepo,
    eventQueue: { add: vi.fn(async () => Promise.reject(new Error('Redis is down'))) },
  });

  await expect(failingRelay.relayUnsentEvents()).rejects.toThrow('Redis is down');
  expect(await findUnsentEventIds()).toEqual([eventId]);

  expect(await outboxRelay.relayUnsentEvents()).toBe(1);
  expect(await findUnsentEventIds()).toEqual([]);
});

test('keeps one job for an event that the queue took before its round failed', async () => {
  const eventId = await addUserDeletedEvent(7);
  await eventQueue.add('user.deleted', { userId: 7 }, { jobId: `outbox-${eventId}` });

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
