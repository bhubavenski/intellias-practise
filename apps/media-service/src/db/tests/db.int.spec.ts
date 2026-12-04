import { logger } from '@library-community/service-lib';
import { sql } from 'kysely';
import { expect, test, vi } from 'vitest';
import { db } from '../db.ts';

test('logs a failed query at the debug level, with its error', async () => {
  const debug = vi.spyOn(logger, 'debug');

  await expect(sql`select * from no_such_table`.execute(db)).rejects.toThrow();

  expect(debug).toHaveBeenCalledWith(
    'Query failed',
    expect.objectContaining({ error: expect.objectContaining({ code: '42P01' }) })
  );
});
