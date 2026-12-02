import {
  EVENT_QUEUES_BY_TYPE,
  logger,
  type EventQueue,
  type EventType,
} from '@library-community/service-lib';
import type { JobsOptions, Queue } from 'bullmq';
import type { createOutboxRepo } from './outbox.repo.ts';

/** The most events that one round sends, so that a round's transaction stays short. */
const ROUND_SIZE = 100;

/**
 * A job that fails is tried again after 1, 2, 4, 8 and 16 seconds. The last thousand finished jobs
 * stay in Redis, so that an event that a round sends again finds its job there and isn't added twice.
 */
const JOB_OPTIONS = {
  attempts: 6,
  backoff: { type: 'exponential', delay: 1_000 },
  removeOnComplete: 1_000,
} satisfies JobsOptions;

/**
 * Puts each of the outbox's unsent events in every queue that EVENT_QUEUES_BY_TYPE names for its
 * type, and marks the events sent. The job's name is the event's type, its data the payload, and
 * its id `outbox-<event id>`, so an event that two rounds send, e.g. when a round fails after a
 * queue took it, is one job in each queue.
 *
 * @example
 * const outboxRelay = createOutboxRelay({ outboxRepo, eventQueues });
 * await outboxRelay.relayUnsentEvents(); // 2: two events went to the queue
 * await outboxRelay.relayUnsentEvents(); // 0: nothing was left to send
 *
 * outboxRelay.start(1_000); // a round now, then one a second
 * await outboxRelay.stop(); // after the round that runs, if any
 */
export function createOutboxRelay(deps: OutboxRelayDeps) {
  let isStopped = false;
  let nextRound: NodeJS.Timeout | undefined;
  let runningRound: Promise<void> = Promise.resolve();

  return {
    relayUnsentEvents,

    /** A round now, then one every `intervalMs` after the last ends. A failed round is logged. */
    start(intervalMs: number): void {
      isStopped = false;
      runRound(intervalMs);
    },

    /** Starts no other round, and waits for the one that runs. */
    async stop(): Promise<void> {
      isStopped = true;
      clearTimeout(nextRound);
      await runningRound;
    },
  };

  /** Sends at most one round's worth of unsent events, oldest first, and answers how many. */
  async function relayUnsentEvents(): Promise<number> {
    const sent = await deps.outboxRepo.sendUnsent(ROUND_SIZE, async (event) => {
      for (const queue of queuesOf(event.type)) {
        await deps.eventQueues[queue].add(event.type, event.payload, {
          ...JOB_OPTIONS,
          jobId: `outbox-${event.id}`,
        });
      }
    });
    // sendUnsent maps no failure to an error: run() throws them all.
    return sent.unwrapOr(0);
  }

  function runRound(intervalMs: number): void {
    runningRound = relayUnsentEvents().then(
      (sentCount) => {
        if (sentCount > 0) logger.info('[outbox] sent events', { count: sentCount });
      },
      (error: unknown) => {
        logger.error('[outbox] sending the events failed', { error });
      }
    );
    void runningRound.then(() => {
      if (!isStopped) nextRound = setTimeout(() => runRound(intervalMs), intervalMs);
    });
  }
}

/** Throws for a type that no service reads, which only a row written by hand can have. */
function queuesOf(type: string): readonly EventQueue[] {
  if (!Object.hasOwn(EVENT_QUEUES_BY_TYPE, type)) {
    throw new Error(`No queue reads the events of type "${type}"`);
  }
  return EVENT_QUEUES_BY_TYPE[type as EventType];
}

export type OutboxRelayDeps = {
  outboxRepo: Pick<ReturnType<typeof createOutboxRepo>, 'sendUnsent'>;
  eventQueues: Record<EventQueue, Pick<Queue, 'add'>>;
};

export type OutboxRelay = ReturnType<typeof createOutboxRelay>;
