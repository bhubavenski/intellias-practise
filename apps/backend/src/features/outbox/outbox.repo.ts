import type { ServiceEvent } from '@library-community/service-lib';
import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

/** The events that the backend sends to the other services, kept until the relay sends them. */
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
  };
}
