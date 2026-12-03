import { transaction, type ServiceEvent } from '@library-community/service-lib';
import type { Kysely, Selectable } from 'kysely';
import { ok, safeTry } from 'neverthrow';
import type { DB, OutboxEvent } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

/** The events that core-service sends to the other services, kept until the relay sends them. */
export function createOutboxRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('outbox_event');

  return {
    /**
     * Writes the event for the relay to send. On a transaction, it commits with the change that the
     * event tells about.
     */
    add(event: ServiceEvent) {
      return run(
        async () => {
          await db
            .insertInto('outbox_event')
            .values({ type: event.type, payload: JSON.stringify(event.payload) })
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    /**
     * Gives the oldest unsent events, at most `limit`, to `sendFn` one at a time, then marks them
     * sent, in one transaction, and answers how many it sent. Their rows stay locked until it
     * commits, and another relay skips them, so two relays don't send one event at once. When
     * `sendFn` throws, nothing is marked, the error is thrown as it is, and the events go again the
     * next time.
     */
    sendUnsent(
      limit: number,
      sendFn: (event: Pick<Selectable<OutboxEvent>, 'id' | 'type' | 'payload'>) => Promise<void>
    ) {
      return transaction(db, async (trx) =>
        safeTry(async function* () {
          const events = yield* await run(
            () =>
              trx
                .selectFrom('outbox_event')
                .select(['id', 'type', 'payload'])
                .where('sentAt', 'is', null)
                .orderBy('id')
                .limit(limit)
                .forUpdate()
                .skipLocked()
                .execute(),
            { debugLabel: 'sendUnsent', errorHandlers: {} }
          );
          if (events.length === 0) return ok(0);

          for (const event of events) await sendFn(event);
          const eventIds = events.map((event) => event.id);
          yield* await run(
            async () => {
              await trx
                .updateTable('outbox_event')
                .set({ sentAt: new Date() })
                .where('id', 'in', eventIds)
                .execute();
            },
            { debugLabel: 'sendUnsent', errorHandlers: {} }
          );
          return ok(events.length);
        })
      );
    },
  };
}
