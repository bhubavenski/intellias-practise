import { expect, test } from 'vitest';
import { outboxRepo } from '../../../../test/repos.ts';
import { db } from '../../../db/db.ts';

test('writes an unsent event with its type and payload', async () => {
  const result = await outboxRepo.add({ type: 'user.deleted', payload: { userId: 7 } });

  expect(result.isOk()).toBe(true);
  expect(await db.selectFrom('outbox_event').selectAll().execute()).toEqual([
    {
      id: expect.any(Number),
      type: 'user.deleted',
      payload: { userId: 7 },
      createdAt: expect.any(Date),
      sentAt: null,
    },
  ]);
});
