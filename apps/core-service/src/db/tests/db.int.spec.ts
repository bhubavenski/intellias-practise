import { logger } from '@library-community/service-lib';
import { sql } from 'kysely';
import { expect, test, vi } from 'vitest';
import { createTestKnex } from '../../../test/knex.ts';
import { CONFIG } from '../../config.ts';
import { db } from '../db.ts';

async function terminateOtherConnections() {
  const otherConnection = createTestKnex(CONFIG);
  try {
    await otherConnection.raw(
      'select pg_terminate_backend(pid) from pg_stat_activity ' +
        'where datname = current_database() and pid <> pg_backend_pid()'
    );
  } finally {
    await otherConnection.destroy();
  }
}

test(
  'logs an idle connection that the server closes, and opens a new one for the next query',
  async () => {
    const loggedError = vi.spyOn(logger, 'error');
    await sql`select 1`.execute(db);

    await terminateOtherConnections();

    await vi.waitFor(() => {
      expect(loggedError).toHaveBeenCalledWith('[db] lost an idle connection', {
        error: { message: 'terminating connection due to administrator command', code: '57P01' },
      });
    });
    const afterLoss = await sql<{ answer: number }>`select 1 as answer`.execute(db);
    expect(afterLoss.rows).toEqual([{ answer: 1 }]);
  }
);
