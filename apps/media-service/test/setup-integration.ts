import { afterAll, beforeEach } from 'vitest';
import { db } from '../src/db/db.ts';
import { resetDb } from './reset-db.ts';

beforeEach(resetDb);

afterAll(async () => {
  await db.destroy();
});
